import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { InputError } from './dates.ts';

export const upstreams = ['myu', 'me'] as const;
export type Upstream = typeof upstreams[number];
export interface ChannelMapping { channel: string | null; upstream: Upstream }

export const channelKey = (channel: string | null): string => JSON.stringify(channel);
export const channelName = (channel: string | null): string => channel === null ? '(missing channel)' : channel === '' ? '(empty channel)' : channel;

export function parseChannelKey(value: string): string | null {
  try {
    const channel: unknown = JSON.parse(value);
    if (typeof channel === 'string' || channel === null) return channel;
  } catch { /* Only JSON strings or null identify a channel. */ }
  throw new InputError('Select a JT channel before saving its mapping. CLI channel names must be JSON strings or null.');
}

export function mappingPath(databaseUrl: string, environment: NodeJS.ProcessEnv, explicit?: string): string | undefined {
  const path = explicit ?? environment.JTM_MAPPING_FILE?.trim();
  if (path) {
    if (!isAbsolute(path)) throw new InputError('The mapping file path must be absolute.');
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
    const data = JSON.parse(content);
    if (data.version !== 1 || !Array.isArray(data.mappings)) throw new Error();
    const seen = new Set<string>();
    for (const row of data.mappings) {
      if (!row || !(typeof row.channel === 'string' || row.channel === null) || !upstreams.includes(row.upstream)) throw new Error();
      const key = channelKey(row.channel);
      if (seen.has(key)) throw new Error();
      seen.add(key);
    }
    return data.mappings.map((row: ChannelMapping) => ({ channel: row.channel, upstream: row.upstream }));
  } catch { throw new InputError('Invalid channel mapping file. Restore a valid version 1 mapping file before continuing.'); }
}

export async function saveMapping(path: string | undefined, channel: string | null, upstream: Upstream | 'unmapped'): Promise<void> {
  if (!path) throw new InputError('Set Mapping file in Workflow Configuration or use --mapping-file for standalone CLI mapping edits.');
  const lock = `${path}.lock`;
  const temporary = `${path}.${randomUUID()}.tmp`;
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  try { await mkdir(lock, { mode: 0o700 }); }
  catch { throw new InputError('Channel mappings are locked. Retry after the other save finishes. If it was interrupted, remove the mapping file’s .lock directory.'); }
  try {
    const mappings = (await loadMappings(path)).filter(row => row.channel !== channel);
    if (upstream !== 'unmapped') mappings.push({ channel, upstream });
    await writeFile(temporary, `${JSON.stringify({ version: 1, mappings }, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
    await rm(lock, { recursive: true, force: true });
  }
}
