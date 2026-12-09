import { Kysely, PostgresDialect, type ColumnType } from 'kysely';
import { Pool } from 'pg';

// Model the columns consumed by the report. PostgreSQL NUMERIC is returned as
// decimal text by pg; never register a floating-point parser for these values.
type ReadOnly<T> = ColumnType<T, never, never>;
interface Database {
  jt_billing: {
    log_time: ReadOnly<Date>;
    type: ReadOnly<string>;
    cost: ReadOnly<string | null>;
  };
  myu_billing: {
    log_time: ReadOnly<Date>;
    type: ReadOnly<string>;
    quota: ReadOnly<string | null>;
  };
  me_billing: {
    cost_time: ReadOnly<Date>;
    status: ReadOnly<string>;
    total_cost: ReadOnly<string | null>;
  };
}

export function createDatabase(databaseUrl: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new Pool({
        connectionString: databaseUrl,
        max: 1,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 5000,
        query_timeout: 12000,
        application_name: 'jtokener-manager',
        options: '-c default_transaction_read_only=on -c statement_timeout=10000 -c lock_timeout=3000',
      }),
    }),
  }).withSchema('public');
}
