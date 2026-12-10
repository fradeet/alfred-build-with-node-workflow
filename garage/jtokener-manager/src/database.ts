import { Kysely, PostgresDialect, type ColumnType, type Insertable } from 'kysely';
import { Pool } from 'pg';

// Model the columns consumed by the report. PostgreSQL NUMERIC is returned as
// decimal text by pg; never register a floating-point parser for these values.
type Imported<T, Input = T> = ColumnType<T, Input, never>;
interface Database {
  bana_billing: {
    log_time: Imported<Date, string>;
    type: Imported<string>;
    amount: Imported<string>;
    reason: Imported<string>;
    request_id: Imported<string>;
  };
  xh_billing: {
    log_time: Imported<Date, string>;
    type: Imported<string>;
    model: Imported<string>;
    amount: Imported<string>;
    detail: Imported<string>;
  };
  tyy_billing: {
    billing_period: Imported<string>;
    bill_type: Imported<string>;
    list_price: Imported<string>;
    discount_amount: Imported<string>;
    payable_amount: Imported<string>;
    payment_type: Imported<string>;
    product_name: Imported<string>;
    billing_mode: Imported<string>;
    resource_id: Imported<string>;
    resource_name: Imported<string>;
    specification: Imported<string>;
    usage_start: Imported<Date, string>;
    usage_end: Imported<Date, string>;
    transaction_time: Imported<Date, string>;
    usage_type: Imported<string>;
    usage_duration: Imported<string>;
    usage_quantity: Imported<string>;
    unit_price: Imported<string>;
    billing_unit: Imported<string>;
    order_no: Imported<string>;
  };
  jt_billing: {
    log_time: Imported<Date, string>;
    type: Imported<string>;
    username: Imported<string>;
    token_name: Imported<string>;
    group_name: Imported<string>;
    model: Imported<string>;
    channel: Imported<string | null>;
    stream: Imported<string>;
    input_tokens: Imported<number | null>;
    output_tokens: Imported<number | null>;
    cache_read_tokens: Imported<number | null>;
    cache_write_tokens: Imported<number | null>;
    cost: Imported<string | null>;
    duration: Imported<string>;
    ip: Imported<string>;
    request_id: Imported<string>;
    detail: Imported<string>;
  };
  myu_billing: {
    log_time: Imported<Date, string>;
    log_id: Imported<string | null>;
    username: Imported<string>;
    token_name: Imported<string | null>;
    group_name: Imported<string | null>;
    type: Imported<string>;
    model: Imported<string | null>;
    input_tokens: Imported<number>;
    input_tokens_uncached: Imported<number>;
    output_tokens: Imported<number>;
    cache_hit_tokens: Imported<number>;
    cache_creation_tokens: Imported<number>;
    quota: Imported<string>;
  };
  me_billing: {
    request_id: Imported<string>;
    api_key: Imported<string>;
    endpoint: Imported<string>;
    input_cost: Imported<string>;
    output_cost: Imported<string>;
    total_cost: Imported<string>;
    cost_time: Imported<Date, string>;
    status: Imported<string>;
    reason: Imported<string>;
  };
}

export type JtBillingInsert = Insertable<Database['jt_billing']>;
export type MyuBillingInsert = Insertable<Database['myu_billing']>;
export type MeBillingInsert = Insertable<Database['me_billing']>;
export type BanaBillingInsert = Insertable<Database['bana_billing']>;
export type XhBillingInsert = Insertable<Database['xh_billing']>;
export type TyyBillingInsert = Insertable<Database['tyy_billing']>;

export function createDatabase(databaseUrl: string, { readOnly = true } = {}): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new Pool({
        connectionString: databaseUrl,
        max: 1,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 5000,
        query_timeout: 12000,
        application_name: 'jtokener-manager',
        options: `-c default_transaction_read_only=${readOnly ? 'on' : 'off'} -c statement_timeout=10000 -c lock_timeout=3000`,
      }),
    }),
  }).withSchema('public');
}
