import { sql } from 'kysely';
import { dateRange, type DateRange } from './dates.ts';
import { createDatabase } from './database.ts';
import { subtractDecimals, sumDecimals } from './money.ts';
import { channelId, channelKey, normalizeMappings, upstreams, type ChannelMapping, type Upstream } from './mappings.ts';

// CSV sources: JT is revenue; the remaining sources are upstream costs.
export const channels = ['jt', 'myu', 'me', 'tyy', 'xh', 'bana'] as const;
export type Channel = typeof channels[number];
export interface ChannelSummary {
  channel: Channel;
  records: string;
  refundRecords: string;
  consumedCny: string;
  refundedCny: string;
  netCny: string;
  credits: string | null;
}
export interface DiscoveredChannel {
  channelId: string | null;
  name: string | null;
  upstream: Upstream | null;
  records: string;
  lastSeen: string | null;
}
export interface UpstreamSummary {
  upstream: Upstream;
  jtChannels: (string | null)[];
  revenueRecords: string;
  revenueCny: string;
  costRecords: string;
  costCny: string;
  profitCny: string;
}
export interface BillingReport {
  range: DateRange;
  currency: 'CNY';
  timezone: 'Asia/Shanghai';
  channels: ChannelSummary[];
  upstreams: UpstreamSummary[];
  jtChannels: DiscoveredChannel[];
  unmapped: { records: string; channelCount: number; revenueCny: string };
  revenueCny: string;
  costCny: string;
  mappedProfitCny: string;
  profitCny: string | null;
}

export async function queryBilling(databaseUrl: string, range: DateRange, mappings: readonly ChannelMapping[] = []): Promise<BillingReport> {
  dateRange(range.start, range.end);
  mappings = normalizeMappings(mappings);
  const db = createDatabase(databaseUrl);
  const start = sql<Date>`${range.start}::date`;
  const end = sql<Date>`(${range.end}::date + interval '1 day')`;
  const zero = sql<string>`0::numeric`;
  try {
    // Discovery spans all dates. Both SELECTs share a read-only repeatable-read
    // snapshot, so an import cannot appear in one result but not the other.
    const { rows, discovered } = await db.transaction().setIsolationLevel('repeatable read').execute(async tx => {
      const { rows: [table] } = await sql<{ available: boolean; xh_available: boolean; bana_available: boolean }>`select to_regclass('public.tyy_billing') is not null as available, to_regclass('public.xh_billing') is not null as xh_available, to_regclass('public.bana_billing') is not null as bana_available`.execute(tx);
      let query = tx.selectFrom('jt_billing')
        .select(eb => [
          sql<Channel>`'jt'`.as('source'), 'channel',
          eb.fn.countAll<string>().as('records'),
          eb.fn.countAll<string>().filterWhere('type', '=', '退款').as('refund_records'),
          eb.fn.coalesce(eb.fn.sum<string>('cost').filterWhere('type', '=', '消耗'), zero).as('consumed'),
          eb.fn.coalesce(eb.fn.sum<string>('cost').filterWhere('type', '=', '退款'), zero).as('refunded'),
          sql<string | null>`null::numeric`.as('credits'),
        ])
        .where('log_time', '>=', start).where('log_time', '<', end)
        .where('type', 'in', ['消耗', '退款']).groupBy('channel')
        .unionAll(tx.selectFrom('myu_billing')
          .select(eb => [
            sql<Channel>`'myu'`.as('source'), sql<string>`null::text`.as('channel'),
            eb.fn.countAll<string>().as('records'),
            eb.fn.countAll<string>().filterWhere('quota', '<', '0').as('refund_records'),
            eb.fn.coalesce(eb.fn.sum<string>('quota').filterWhere('quota', '>', '0'), zero).as('consumed'),
            sql<string>`-${eb.fn.coalesce(eb.fn.sum<string>('quota').filterWhere('quota', '<', '0'), zero)}`.as('refunded'),
            sql<string | null>`null::numeric`.as('credits'),
          ])
          .where('log_time', '>=', start).where('log_time', '<', end).where('type', '=', '消费'))
        .unionAll(tx.selectFrom('me_billing')
          .select(eb => [
            sql<Channel>`'me'`.as('source'), sql<string>`null::text`.as('channel'),
            eb.fn.countAll<string>().as('records'),
            eb.fn.countAll<string>().filterWhere('status', '=', 'REFUNDED').as('refund_records'),
            sql<string>`${eb.fn.coalesce(eb.fn.sum<string>('total_cost'), zero)} * 0.0099`.as('consumed'),
            zero.as('refunded'), eb.fn.coalesce(eb.fn.sum<string>('total_cost'), zero).as('credits'),
          ])
          .where('cost_time', '>=', start).where('cost_time', '<', end));
      if (table!.available) {
        query = query.unionAll(tx.selectFrom('tyy_billing').select(eb => [
          sql<Channel>`'tyy'`.as('source'), sql<string>`null::text`.as('channel'),
          eb.fn.countAll<string>().as('records'),
          eb.fn.countAll<string>().filterWhere('payable_amount', '<', '0').as('refund_records'),
          eb.fn.coalesce(eb.fn.sum<string>('payable_amount').filterWhere('payable_amount', '>=', '0'), zero).as('consumed'),
          sql<string>`-${eb.fn.coalesce(eb.fn.sum<string>('payable_amount').filterWhere('payable_amount', '<', '0'), zero)}`.as('refunded'),
          sql<string | null>`null::numeric`.as('credits'),
        ]).where('usage_start', '>=', start).where('usage_start', '<', end));
      }
      if (table!.xh_available) {
        query = query.unionAll(tx.selectFrom('xh_billing').select(eb => [
          sql<Channel>`'xh'`.as('source'), sql<string>`null::text`.as('channel'),
          eb.fn.countAll<string>().as('records'),
          eb.fn.countAll<string>().filterWhere('type', '=', 'unfreeze').as('refund_records'),
          sql<string>`-${eb.fn.coalesce(eb.fn.sum<string>('amount').filterWhere('type', '=', 'usage'), zero)}`.as('consumed'),
          zero.as('refunded'), sql<string | null>`null::numeric`.as('credits'),
        ]).where('log_time', '>=', start).where('log_time', '<', end));
      }
      if (table!.bana_available) {
        query = query.unionAll(tx.selectFrom('bana_billing').select(eb => [
          sql<Channel>`'bana'`.as('source'), sql<string>`null::text`.as('channel'),
          eb.fn.countAll<string>().as('records'),
          eb.fn.countAll<string>().filterWhere('amount', '>', '0').as('refund_records'),
          sql<string>`-${eb.fn.coalesce(eb.fn.sum<string>('amount').filterWhere('amount', '<', '0'), zero)}`.as('consumed'),
          eb.fn.coalesce(eb.fn.sum<string>('amount').filterWhere('amount', '>', '0'), zero).as('refunded'),
          sql<string | null>`null::numeric`.as('credits'),
        ]).where('log_time', '>=', start).where('log_time', '<', end));
      }
      const rows = await query.execute();
      const discovered = await tx.selectFrom('jt_billing')
        .select(eb => ['channel', eb.fn.countAll<string>().as('records'),
          sql<string>`max(log_time)::text`.as('last_seen')])
        .where('type', 'in', ['消耗', '退款']).groupBy('channel').orderBy('channel').execute();
      return { rows, discovered };
    });
    const mapping = new Map(mappings.map(row => [channelKey(row.channel), row.upstream]));
    const jtRows = rows.filter(row => row.source === 'jt');
    const count = (values: readonly string[]) => values.reduce((sum, value) => sum + BigInt(value), 0n).toString();
    const rawChannels: ChannelSummary[] = channels.map(channel => {
      const sourceRows = rows.filter(row => row.source === channel);
      const consumed = sumDecimals(sourceRows.map(row => row.consumed));
      const refunded = sumDecimals(sourceRows.map(row => row.refunded));
      return {
        channel, records: count(sourceRows.map(row => row.records)), refundRecords: count(sourceRows.map(row => row.refund_records)),
        consumedCny: consumed, refundedCny: refunded, netCny: subtractDecimals(consumed, refunded),
        credits: channel === 'me' ? sumDecimals(sourceRows.map(row => row.credits!)) : null,
      };
    });
    const discoveredById = new Map<string, DiscoveredChannel>();
    for (const row of discovered) {
      const key = channelKey(row.channel);
      const existing = discoveredById.get(key);
      if (existing) {
        existing.records = count([existing.records, row.records]);
        // Use the latest observed name for display; identity survives renames.
        if (row.last_seen && (!existing.lastSeen || row.last_seen > existing.lastSeen)) {
          existing.name = row.channel;
          existing.lastSeen = row.last_seen;
        }
      } else {
        discoveredById.set(key, {
          channelId: channelId(row.channel), name: row.channel, records: row.records, lastSeen: row.last_seen,
          upstream: mapping.get(key) ?? null,
        });
      }
    }
    const jtChannels = [...discoveredById.values()];
    for (const row of mappings) {
      if (!discoveredById.has(channelKey(row.channel))) {
        jtChannels.push({ channelId: channelId(row.channel), name: row.channel, records: '0', lastSeen: null, upstream: row.upstream });
      }
    }
    const upstreamSummaries = upstreams.map(upstream => {
      const revenueRows = jtRows.filter(row => mapping.get(channelKey(row.channel)) === upstream);
      const revenueCny = subtractDecimals(sumDecimals(revenueRows.map(row => row.consumed)), sumDecimals(revenueRows.map(row => row.refunded)));
      const cost = rawChannels.find(row => row.channel === upstream)!;
      return {
        upstream, jtChannels: jtChannels.filter(row => row.upstream === upstream).map(row => row.name),
        revenueRecords: count(revenueRows.map(row => row.records)), revenueCny,
        costRecords: cost.records, costCny: cost.netCny, profitCny: subtractDecimals(revenueCny, cost.netCny),
      };
    });
    const unmatched = jtRows.filter(row => !mapping.has(channelKey(row.channel)));
    const revenueCny = rawChannels[0]!.netCny;
    const costCny = sumDecimals(upstreamSummaries.map(row => row.costCny));
    return {
      range, currency: 'CNY', timezone: 'Asia/Shanghai', channels: rawChannels,
      upstreams: upstreamSummaries, jtChannels,
      unmapped: {
        records: count(unmatched.map(row => row.records)), channelCount: new Set(unmatched.map(row => channelKey(row.channel))).size,
        revenueCny: subtractDecimals(sumDecimals(unmatched.map(row => row.consumed)), sumDecimals(unmatched.map(row => row.refunded))),
      },
      revenueCny, costCny,
      mappedProfitCny: sumDecimals(upstreamSummaries.map(row => row.profitCny)),
      profitCny: unmatched.length ? null : subtractDecimals(revenueCny, costCny),
    };
  } finally { await db.destroy(); }
}
