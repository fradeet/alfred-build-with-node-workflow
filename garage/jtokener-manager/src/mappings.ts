import { InputError } from './dates.ts';

export const upstreams = ['myu', 'me', 'tyy', 'xh', 'bana'] as const;
export type Upstream = typeof upstreams[number];
export interface ChannelMapping { channel: string | null; upstream: Upstream }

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

// Configuration syntax is intentionally limited to channel IDs. All numeric
// identities remain strings so large IDs never lose precision.
export function parseChannelMappings(value = ''): ChannelMapping[] {
  const mappings: ChannelMapping[] = [];
  const seenUpstreams = new Set<string>();
  const assigned = new Map<string, { upstream: Upstream; line: number }>();
  for (const [index, raw] of value.split(/\r\n|\n|\r/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const fail = (message: string): never => { throw new InputError(`Channel mappings line ${index + 1}: ${message}`); };
    const match = /^(myu|me|tyy|xh|bana)\s*=\s*(.*)$/i.exec(line);
    if (!match) fail('Use one upstream per line: myu=9,12, me=3, tyy=15, xh=20 or bana=21.');
    const upstream = match![1]!.toLowerCase() as Upstream;
    if (seenUpstreams.has(upstream)) fail('Each upstream may appear on only one line.');
    seenUpstreams.add(upstream);
    if (!match![2]!.trim()) continue;
    for (const token of match![2]!.split(',')) {
      const idText = token.trim();
      if (!/^#?[0-9]+$/.test(idText)) fail('Channel IDs must be comma-separated digits with an optional # prefix.');
      const id = BigInt(idText.replace(/^#/, '')).toString();
      const previous = assigned.get(id);
      if (previous && previous.upstream !== upstream) fail(`Channel #${id} is already assigned to ${previous.upstream.toUpperCase()} on line ${previous.line}.`);
      if (!previous) {
        assigned.set(id, { upstream, line: index + 1 });
        mappings.push({ channel: `#${id}`, upstream });
      }
    }
  }
  return mappings;
}

export function normalizeMappings(rows: readonly ChannelMapping[]): ChannelMapping[] {
  const mappings = new Map<string, ChannelMapping>();
  for (const row of rows) {
    const channel = channelIdentity(row.channel);
    const key = channelKey(channel);
    const previous = mappings.get(key);
    if (previous && previous.upstream !== row.upstream) {
      throw new InputError('Conflicting upstream mappings for the same JT channel ID. Check Channel mappings in Workflow Configuration.');
    }
    mappings.set(key, { channel, upstream: row.upstream });
  }
  return [...mappings.values()];
}
