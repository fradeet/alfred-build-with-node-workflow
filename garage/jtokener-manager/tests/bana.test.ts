import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readBillingFile, parseBanaWorkbook } from '../src/billing-files.ts';
import { parseBillingCsv } from '../src/csv.ts';
import { csvRecord, csvText } from './csv-fixtures.ts';
import { parseChannelMappings } from '../src/mappings.ts';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

test('Bana reads exported numeric Excel cells and retains same-ID same-time charge and refund', async () => {
  const parsed = await readBillingFile('bana', fixture('bana-balance.xlsx'));
  if (parsed.channel !== 'bana') throw new Error();
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0]!.amount, '-0.100000');
  assert.equal(parsed.rows[1]!.amount, '0.100000');
  assert.equal(parsed.rows[0]!.log_time, '2026-12-26 11:33:27');
  assert.equal(parsed.rows[0]!.request_id, parsed.rows[1]!.request_id);
  assert.equal(parsed.rows[0]!.log_time, parsed.rows[1]!.log_time);
  assert.equal(parsed.rows[2]!.amount, '-0.030000');
  assert.deepEqual(parseChannelMappings('bana=#21'), [{channel:'#21',upstream:'bana'}]);
});

test('Bana rejects formulas, unrelated sheets, non-Excel bytes, missing files and wrong import sources', async () => {
  assert.throws(()=>parseBanaWorkbook(Buffer.from('not an Excel workbook')), /Unable to parse Bana Excel/);
  assert.throws(()=>parseBanaWorkbook(Buffer.from('PKbroken')), /Unable to parse Bana Excel/);
  assert.throws(()=>parseBanaWorkbook(Buffer.alloc(0)), /Unable to parse Bana Excel/);
  assert.throws(()=>parseBillingCsv('bana', csvText('bana', [csvRecord('bana', {'类型':'unknown-type'})])), /CSV record 1/);
  assert.throws(()=>parseBillingCsv('bana', csvText('bana', [csvRecord('bana', {'变动金额':'-0.0000001'})])), /CSV record 1/);
  assert.throws(()=>parseBanaWorkbook(Buffer.from('a,b\n1,2')), /Unable to parse/);
  for (const [name, message] of [['bana-formula.xlsx', /without formulas/], ['bana-other-sheet.xlsx', /余额明细 worksheet/]] as const) {
    const buffer = await readFile(fixture(name));
    assert.throws(()=>parseBanaWorkbook(buffer), message);
  }
  await assert.rejects(readBillingFile('bana', '/missing.xlsx'), /Unable to read Bana Excel/);
  await assert.rejects(readBillingFile('xh', fixture('bana-balance.xlsx')), /supported only for Bana/);
});

test('Bana converts explicit offsets to Shanghai independently of process TZ and preserves microseconds', () => {
  const row = (time: string) => {
    const parsed = parseBillingCsv('bana', csvText('bana',[csvRecord('bana',{'时间':time})]));
    if(parsed.channel!=='bana')throw new Error();
    return parsed.rows[0]!.log_time;
  };
  assert.equal(row('2026-12-09T16:00:00Z'), '2026-12-10 00:00:00');
  assert.equal(row('2026-12-09T23:00:00+07:00'), '2026-12-10 00:00:00');
  assert.equal(row('2026-12-10T00:00:00.000001+08:00'), '2026-12-10 00:00:00.000001');
  assert.equal(row('2026-12-10T00:00:00.100000+08:00'), '2026-12-10 00:00:00.1');
  for(const time of ['2026-02-30T11:00:00+08:00','2026-12-10T24:00:00+08:00','2026-12-10T10:00:00+25:00','2026-12-10 11:00:00','2026-12-10T10:00:00+08:60'])assert.throws(()=>row(time),/CSV record 1/);
});

test('Bana accepts extra exported columns and excludes recharge/adjustments explicitly', async () => {
  const parsed = await readBillingFile('bana', fixture('bana-extra-columns.xlsx'));
  const original = await readBillingFile('bana', fixture('bana-balance.xlsx'));
  if (parsed.channel !== 'bana') throw new Error();
  assert.deepEqual(parsed.rows, original.rows);
  assert.equal(parsed.excluded, 2);
  const row = csvRecord('bana');
  const parsedCsv = parseBillingCsv('bana', csvText('bana', [row,
    csvRecord('bana', {'类型':'充值','请求日志 ID':''}), csvRecord('bana', {'类型':'其他','请求日志 ID':''}),
  ]));
  if (parsedCsv.channel !== 'bana') throw new Error();
  assert.equal(parsedCsv.excluded, 2);
  assert.equal(parsedCsv.rows.length, 1);
  assert.throws(()=>parseBillingCsv('bana',csvText('bana',[row,csvRecord('bana',{'类型':'unknown'})])),/CSV record 2/);
  assert.throws(()=>parseBillingCsv('bana',csvText('bana',[row],['类型','变动金额','原因','请求日志 ID'])),/headers do not match/);
});
