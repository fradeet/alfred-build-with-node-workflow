import postgres from 'postgres';
import { dateRange, type DateRange } from './dates.ts';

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

// One statement gives all three channels a consistent snapshot. Date bounds
// use the stored timestamp-without-time-zone values and include the entire end
// day. NUMERIC stays in PostgreSQL; all money leaves the query as decimal text.
export const SUMMARY_SQL = `
WITH amounts AS (
  SELECT 'jt' AS channel, count(*) AS records,
    count(*) FILTER (WHERE type = '退款') AS refund_records,
    coalesce(sum(cost) FILTER (WHERE type = '消耗'), 0) AS consumed,
    coalesce(sum(cost) FILTER (WHERE type = '退款'), 0) AS refunded,
    NULL::numeric AS credits
  FROM public.jt_billing
  WHERE log_time >= $1::date AND log_time < ($2::date + interval '1 day')
    AND type IN ('消耗', '退款')
  UNION ALL
  SELECT 'myu', count(*), count(*) FILTER (WHERE quota < 0),
    coalesce(sum(quota) FILTER (WHERE quota > 0), 0),
    -coalesce(sum(quota) FILTER (WHERE quota < 0), 0), NULL::numeric
  FROM public.myu_billing
  WHERE log_time >= $1::date AND log_time < ($2::date + interval '1 day')
    AND type = '消费'
  UNION ALL
  SELECT 'me', count(*), count(*) FILTER (WHERE status = 'REFUNDED'),
    coalesce(sum(total_cost), 0) * 0.0099, 0::numeric,
    coalesce(sum(total_cost), 0)
  FROM public.me_billing
  WHERE cost_time >= $1::date AND cost_time < ($2::date + interval '1 day')
)
SELECT channel, records::text, refund_records::text,
  consumed::text AS consumed_cny, refunded::text AS refunded_cny,
  (consumed - refunded)::text AS net_cny, credits::text,
  (sum(consumed - refunded) OVER ())::text AS total_cny
FROM amounts
ORDER BY CASE channel WHEN 'jt' THEN 1 WHEN 'myu' THEN 2 ELSE 3 END
`;

interface SummaryRow {
  channel: Channel;
  records: string;
  refund_records: string;
  consumed_cny: string;
  refunded_cny: string;
  net_cny: string;
  credits: string | null;
  total_cny: string;
}

export async function queryBilling(databaseUrl: string, range: DateRange): Promise<BillingReport> {
  dateRange(range.start, range.end);
  const sql = postgres(databaseUrl, {
    max: 1,
    connect_timeout: 5,
    idle_timeout: 5,
    prepare: false,
    connection: {
      application_name: 'jtokener-manager',
      default_transaction_read_only: true,
      statement_timeout: 10000,
      lock_timeout: 3000,
    },
    onnotice: () => {},
  });
  try {
    const rows = await sql.unsafe<SummaryRow[]>(SUMMARY_SQL, [range.start, range.end]);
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
    await sql.end({ timeout: 1 });
  }
}
