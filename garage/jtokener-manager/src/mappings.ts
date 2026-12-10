import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { InputError } from './dates.ts';
import { z } from 'zod';

export const upstreams = ['myu', 'me', 'tyy'] as const;
export type Upstream = typeof upstreams[number];
const channelSchema = z.string().nullable();
const channelMappingSchema = z.object({ channel: channelSchema, upstream: z.enum(upstreams) });
export type ChannelMapping = z.infer<typeof channelMappingSchema>;

// IDs stay decimal strings, including IDs beyond JavaScript's safe integer range.
export function channelId(channel: string | null): string | null {
  const match = channel?.match(/^#([0-9]+)(?:\s|$)/);
  return match ? BigInt(match[1]!).toString() : null;
}

export function channelIdentity(channel: string | null): string | null {
  const id = channelId(channel);
  return id === null ? channel : `#${id}`;
}

export const channelKey = (channel: string | null): string => JSON.stringify(channelIdentity(channel));
export const channelName = (channel: string | null): string => channel === null ? '(missing channel)' : channel === '' ? '(empty channel)' : channel;

const mappingFileSchema = z.object({
  version: z.literal(1),
  mappings: z.array(channelMappingSchema).superRefine((rows, ctx) => {
    const seen = new Set<string>();
    for (const [index, row] of rows.entries()) {
      const key = JSON.stringify(row.channel);
      if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [index, 'channel'], message: 'Duplicate channel mapping.' });
      seen.add(key);
    }
  }),
});
const absolutePathSchema = z.string().refine(isAbsolute);

export function parseChannelKey(value: string): string | null {
  try {
    const result = channelSchema.safeParse(JSON.parse(value));
    if (result.success) return result.data;
  } catch { /* Only JSON strings or null identify a channel. */ }
  throw new InputError('Select a JT channel before saving its mapping. CLI channel names must be JSON strings or null.');
}

export function mappingPath(databaseUrl: string, environment: NodeJS.ProcessEnv, explicit?: string): string | undefined {
  const path = explicit ?? environment.JTM_MAPPING_FILE?.trim();
  if (path) {
    if (!absolutePathSchema.safeParse(path).success) throw new InputError('The mapping file path must be absolute.');
    return path;
  }
  if (!environment.alfred_workflow_data) return undefined;
  const database = new URL(databaseUrl);
  // Separate databases while preserving mappings across password/account changes.
  const identity = `${database.hostname}:${database.port || '5432'}${database.pathname}`;
  const key = createHash('sha256').update(identity).digest('hex').slice(0, 20);
  return join(environment.alfred_workflow_data, `channel-mappings-${key}.json`);
}

export async function loadMappings(path?: string): Promise<ChannelMapping[]> {
  if (!path) return [];
  let content: string;
  try { content = await readFile(path, 'utf8'); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw new InputError('Unable to read channel mappings. Check the mapping file permissions.');
  }
  try {
    return normalizeMappings(mappingFileSchema.parse(JSON.parse(content)).mappings);
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError('Invalid channel mapping file. Restore a valid version 1 mapping file before continuing.');
  }
}

export function normalizeMappings(rows: readonly ChannelMapping[]): ChannelMapping[] {
  const mappings = new Map<string, ChannelMapping>();
  for (const row of rows) {
    const channel = channelIdentity(row.channel);
    const key = channelKey(channel);
    const previous = mappings.get(key);
    if (previous && previous.upstream !== row.upstream) {
      throw new InputError('Conflicting upstream mappings for the same JT channel ID. Resolve the mapping file before continuing.');
    }
    mappings.set(key, { channel, upstream: row.upstream });
  }
  return [...mappings.values()];
}

export async function saveMapping(path: string | undefined, channel: string | null, upstream: Upstream | 'unmapped'): Promise<void> {
  if (!path) throw new InputError('Set Mapping file in Workflow Configuration or use --mapping-file for standalone CLI mapping edits.');
  const lock = `${path}.lock`;
  const temporary = `${path}.${randomUUID()}.tmp`;
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  try { await mkdir(lock, { mode: 0o700 }); }
  catch { throw new InputError('Channel mappings are locked. Retry after the other save finishes. If it was interrupted, remove the mapping file’s .lock directory.'); }
  try {
    const mappings = (await loadMappings(path)).filter(row => channelKey(row.channel) !== channelKey(channel));
    if (upstream !== 'unmapped') mappings.push({ channel: channelIdentity(channel), upstream });
    await writeFile(temporary, `${JSON.stringify({ version: 1, mappings }, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
    await rm(lock, { recursive: true, force: true });
  }
}
