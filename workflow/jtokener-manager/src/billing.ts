import { sql } from 'kysely';
import { dateRange, type DateRange } from './dates.ts';
import { createDatabase } from './database.ts';

export const channels = ['jt', 'myu', 'me'] as const;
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
export interface BillingReport {
  range: DateRange;
  currency: 'CNY';
  timezone: 'Asia/Shanghai';
  channels: ChannelSummary[];
  totalCny: string;
}

export async function queryBilling(databaseUrl: string, range: DateRange): Promise<BillingReport> {
  dateRange(range.start, range.end);
  const db = createDatabase(databaseUrl);
  const start = sql<Date>`${range.start}::date`;
  const end = sql<Date>`(${range.end}::date + interval '1 day')`;
  const zero = sql<string>`0::numeric`;
  try {
    // A single CTE/UNION statement retains a consistent snapshot. Use builders
    // for tables, filters and aggregates; SQL fragments only express numeric
    // arithmetic, casts and interval boundaries. All values are parameterized.
    const rows = await db.with('amounts', qb => qb
      .selectFrom('jt_billing')
      .select(eb => [
        sql<Channel>`'jt'`.as('channel'),
        eb.fn.countAll<string>().as('records'),
        eb.fn.countAll<string>().filterWhere('type', '=', '退款').as('refund_records'),
        eb.fn.coalesce(eb.fn.sum<string>('cost').filterWhere('type', '=', '消耗'), zero).as('consumed'),
        eb.fn.coalesce(eb.fn.sum<string>('cost').filterWhere('type', '=', '退款'), zero).as('refunded'),
        sql<string | null>`null::numeric`.as('credits'),
      ])
      .where('log_time', '>=', start).where('log_time', '<', end)
      .where('type', 'in', ['消耗', '退款'])
      .unionAll(qb.selectFrom('myu_billing')
        .select(eb => [
          sql<Channel>`'myu'`.as('channel'),
          eb.fn.countAll<string>().as('records'),
          eb.fn.countAll<string>().filterWhere('quota', '<', '0').as('refund_records'),
          eb.fn.coalesce(eb.fn.sum<string>('quota').filterWhere('quota', '>', '0'), zero).as('consumed'),
          sql<string>`-${eb.fn.coalesce(eb.fn.sum<string>('quota').filterWhere('quota', '<', '0'), zero)}`.as('refunded'),
          sql<string | null>`null::numeric`.as('credits'),
        ])
        .where('log_time', '>=', start).where('log_time', '<', end)
        .where('type', '=', '消费'))
      .unionAll(qb.selectFrom('me_billing')
        .select(eb => [
          sql<Channel>`'me'`.as('channel'),
          eb.fn.countAll<string>().as('records'),
          eb.fn.countAll<string>().filterWhere('status', '=', 'REFUNDED').as('refund_records'),
          sql<string>`${eb.fn.coalesce(eb.fn.sum<string>('total_cost'), zero)} * 0.0099`.as('consumed'),
          zero.as('refunded'),
          eb.fn.coalesce(eb.fn.sum<string>('total_cost'), zero).as('credits'),
        ])
        .where('cost_time', '>=', start).where('cost_time', '<', end)))
      .selectFrom('amounts')
      .select(eb => [
        'channel',
        eb.cast<string>('records', 'text').as('records'),
        eb.cast<string>('refund_records', 'text').as('refund_records'),
        eb.cast<string>('consumed', 'text').as('consumed_cny'),
        eb.cast<string>('refunded', 'text').as('refunded_cny'),
        eb.cast<string>(eb('consumed', '-', eb.ref('refunded')), 'text').as('net_cny'),
        eb.cast<string | null>('credits', 'text').as('credits'),
        eb.cast<string>(eb.fn.sum<string>(eb('consumed', '-', eb.ref('refunded'))).over(), 'text').as('total_cny'),
      ])
      .orderBy(eb => eb.case('channel').when('jt').then(1).when('myu').then(2).else(3).end())
      .execute();
    return {
      range, currency: 'CNY', timezone: 'Asia/Shanghai',
      channels: rows.map(row => ({
        channel: row.channel, records: row.records, refundRecords: row.refund_records,
        consumedCny: row.consumed_cny, refundedCny: row.refunded_cny,
        netCny: row.net_cny, credits: row.credits,
      })),
      totalCny: rows[0]!.total_cny,
    };
  } finally {
    await db.destroy();
  }
}
