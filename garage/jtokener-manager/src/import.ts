import { sql } from 'kysely';
import { channels, type Channel } from './billing.ts';
import { readBillingFile } from './billing-files.ts';
import { createDatabase } from './database.ts';
import { billingPeriodSchema } from './csv-schemas.ts';
import { InputError } from './dates.ts';

export interface ImportResult {
  channel: Channel;
  records: number;
  inserted: number;
  skipped: number;
  excluded?: number;
  billingPeriod?: string;
  replaced?: number;
}

export async function importBillingCsv(databaseUrl: string, channel: Channel, file: string, billingPeriod?: string): Promise<ImportResult> {
  // Validate the entire CSV before opening a writable connection. All batches
  // then share one transaction so a later error cannot leave a partial import.
  const parsed = await readBillingFile(channel, file);
  let period: string | undefined;
  if (parsed.channel === 'tyy') {
    const result = billingPeriodSchema.safeParse(billingPeriod);
    if (!result.success) throw new InputError('Select a TYY billing period (YYYYMM) before importing.');
    period = result.data;
    parsed.rows = parsed.rows.filter(row => row.billing_period === period);
    if (!parsed.rows.length) throw new InputError('The CSV contains no records for the selected billing period.');
  } else if (billingPeriod && billingPeriod !== 'all') {
    throw new InputError('Billing period selection is only supported for TYY.');
  }
  const db = createDatabase(databaseUrl, { readOnly: false });
  try {
    let replaced = 0;
    const inserted = await db.transaction().execute(async tx => {
      // Serialize workflow imports of the same channel, including the explicit
      // duplicate check needed for MYU's NULL log_id (not covered by UNIQUE).
      await sql`select pg_advisory_xact_lock(4871245, ${channels.indexOf(channel)})`.execute(tx);
      let inserted = 0;
      if (parsed.channel === 'tyy') {
        // Replace exactly one period. Preserve every source row, including
        // identical records; the deletion and all insert batches are atomic.
        const deleted = await tx.deleteFrom('tyy_billing').where('billing_period', '=', period!).executeTakeFirstOrThrow();
        replaced = Number(deleted.numDeletedRows);
        for (let offset = 0; offset < parsed.rows.length; offset += 250) {
          const result = await tx.insertInto('tyy_billing').values(parsed.rows.slice(offset, offset + 250)).executeTakeFirstOrThrow();
          inserted += Number(result.numInsertedOrUpdatedRows);
        }
      } else if (parsed.channel === 'bana') {
        for (let offset = 0; offset < parsed.rows.length; offset += 250) {
          const result = await tx.insertInto('bana_billing').values(parsed.rows.slice(offset, offset + 250))
            .onConflict(oc => oc.columns(['request_id', 'log_time', 'type', 'amount', 'reason']).doNothing()).executeTakeFirstOrThrow();
          inserted += Number(result.numInsertedOrUpdatedRows);
        }
      } else if (parsed.channel === 'xh') {
        for (let offset = 0; offset < parsed.rows.length; offset += 250) {
          const result = await tx.insertInto('xh_billing').values(parsed.rows.slice(offset, offset + 250))
            .onConflict(oc => oc.column('log_time').doNothing()).executeTakeFirstOrThrow();
          inserted += Number(result.numInsertedOrUpdatedRows);
        }
      } else if (parsed.channel === 'jt' || parsed.channel === 'me') {
        for (let offset = 0; offset < parsed.rows.length; offset += 250) {
          const result = parsed.channel === 'jt'
            ? await tx.insertInto('jt_billing').values(parsed.rows.slice(offset, offset + 250))
              .onConflict(oc => oc.columns(['request_id', 'log_time']).doNothing()).executeTakeFirstOrThrow()
            : await tx.insertInto('me_billing').values(parsed.rows.slice(offset, offset + 250))
              .onConflict(oc => oc.column('request_id').doNothing()).executeTakeFirstOrThrow();
          inserted += Number(result.numInsertedOrUpdatedRows);
        }
      } else {
        const identified = parsed.rows.filter(row => row.log_id !== null);
        for (let offset = 0; offset < identified.length; offset += 250) {
          const result = await tx.insertInto('myu_billing').values(identified.slice(offset, offset + 250))
            .onConflict(oc => oc.columns(['log_id', 'log_time']).doNothing()).executeTakeFirstOrThrow();
          inserted += Number(result.numInsertedOrUpdatedRows);
        }
        for (const row of parsed.rows.filter(row => row.log_id === null)) {
          let existing = tx.selectFrom('myu_billing').select('log_time');
          for (const [column, value] of Object.entries(row)) {
            existing = existing.where(sql<boolean>`${sql.ref(column)} is not distinct from ${value}`);
          }
          if (await existing.limit(1).executeTakeFirst()) continue;
          const result = await tx.insertInto('myu_billing').values(row)
            .onConflict(oc => oc.columns(['log_id', 'log_time']).doNothing()).executeTakeFirstOrThrow();
          inserted += Number(result.numInsertedOrUpdatedRows);
        }
      }
      return inserted;
    });
    return { channel, records: parsed.rows.length, inserted, skipped: parsed.rows.length - inserted,
      ...(parsed.channel === 'bana' && parsed.excluded ? { excluded: parsed.excluded } : {}),
      ...(period ? { billingPeriod: period, replaced } : {}) };
  } finally { await db.destroy(); }
}
