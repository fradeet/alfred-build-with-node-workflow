import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { csvHeaders, parseBillingCsv, readBillingCsv } from '../src/csv.ts';
import { csvRecord, csvText } from './csv-fixtures.ts';
import { InputError } from '../src/dates.ts';

test('CSV parser preserves quoted text, BOM, monetary precision and channel-specific mappings', () => {
  const jt = parseBillingCsv('jt', csvText('jt', [csvRecord('jt')]) + '\r\n');
  assert.equal(jt.channel, 'jt');
  if (jt.channel !== 'jt') throw new Error();
  assert.equal(jt.rows[0]!.detail, 'quoted, "detail"\nsecond line');
  assert.equal(jt.rows[0]!.cost, '1.005000');
  assert.equal(jt.rows[0]!.input_tokens, 12);
  assert.equal(jt.rows[0]!.stream, '是');
  assert.equal(jt.rows[0]!.ip, '');
  const myu = parseBillingCsv('myu', csvText('myu', [csvRecord('myu', { '平台日志ID': '', '类型': '系统', '令牌名称': '' })]));
  if (myu.channel !== 'myu') throw new Error();
  assert.equal(myu.rows[0]!.log_id, null);
  assert.equal(myu.rows[0]!.token_name, null);
  assert.equal(myu.rows[0]!.quota, '-0.500000');
  assert.equal(myu.rows[0]!.input_tokens_uncached, 7);
  const me = parseBillingCsv('me', csvText('me', [csvRecord('me')]));
  if (me.channel !== 'me') throw new Error();
  assert.equal(me.rows[0]!.status, 'REFUNDED');
  assert.equal(me.rows[0]!.total_cost, '25.50');
});

test('headers are mapped by name, reject wrong channel/duplicate headers, and empty files are explicit', () => {
  assert.deepEqual(parseBillingCsv('me', csvText('me', [csvRecord('me')], [...csvHeaders.me].reverse())),
    parseBillingCsv('me', csvText('me', [csvRecord('me')])));
  assert.throws(() => parseBillingCsv('myu', csvText('jt', [csvRecord('jt')])), /headers do not match/);
  assert.throws(() => parseBillingCsv('me', csvText('me', [csvRecord('me')], [...csvHeaders.me.slice(0, -1), csvHeaders.me[0]])), /headers do not match/);
  assert.throws(() => parseBillingCsv('jt', csvText('jt', [])), /no billing records/);
  assert.throws(() => parseBillingCsv('jt', ''), /no billing records/);
});

test('JT recharge rows preserve absent counters and cost as NULL while financial rows still require cost', () => {
  const recharge = csvRecord('jt', {
    '类型': '充值', '费用': '', '输入 Token': '', '输出 Token': '', '缓存读取': '', '缓存写入': '',
  });
  const parsed = parseBillingCsv('jt', csvText('jt', [recharge]));
  if (parsed.channel !== 'jt') throw new Error();
  assert.equal(parsed.rows[0]!.cost, null);
  assert.equal(parsed.rows[0]!.input_tokens, null);
  assert.equal(parsed.rows[0]!.output_tokens, null);
  assert.equal(parsed.rows[0]!.cache_read_tokens, null);
  assert.equal(parsed.rows[0]!.cache_write_tokens, null);
  assert.throws(() => parseBillingCsv('jt', csvText('jt', [{ ...recharge, '类型': '消耗' }])), /费用 must be a decimal/);
  assert.throws(() => parseBillingCsv('jt', csvText('jt', [{ ...recharge, '类型': '退款' }])), /费用 must be a decimal/);
});

test('invalid amounts, timestamps, counters and missing request IDs fail before insertion without echoing record values', () => {
  for (const overrides of [
    { '费用': '¥1.0000001' }, { '费用': '¥1000000.00' }, { '费用': '1e5' },
    { '时间': '2026-02-30 12:00:00' }, { '时间': '2026-12-12 24:00:00' },
    { '输入 Token': '2147483648' }, { '输出 Token': '-1' }, { '请求 ID': '' },
  ]) {
    assert.throws(() => parseBillingCsv('jt', csvText('jt', [csvRecord('jt'), csvRecord('jt', overrides)])), /CSV record 2/);
  }
  assert.throws(() => parseBillingCsv('jt', csvText('jt', [csvRecord('jt')]) + '"private-record-value'), error => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /Invalid CSV structure/);
    assert.ok(!error.message.includes('private-record-value'));
    return true;
  });
});

test('file input accepts spaces and Unicode paths and rejects invalid UTF-8 or missing files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-csv-'));
  const file = join(directory, '账单 "test".csv');
  try {
    await writeFile(file, csvText('me', [csvRecord('me')]));
    assert.equal((await readBillingCsv('me', file)).rows.length, 1);
    await writeFile(file, Buffer.from([0xff, 0xfe, 0x61]));
    await assert.rejects(readBillingCsv('me', file), /UTF-8/);
    await assert.rejects(readBillingCsv('me', join(directory, 'missing')), /Unable to read/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('schema conversion preserves text, nullable whitespace, integer bounds and local timestamp precision', () => {
  const jt = parseBillingCsv('jt', csvText('jt', [csvRecord('jt', {
    '时间': ' 2024-02-29 23:59:59.123456 ', '输入 Token': '2147483647', '缓存读取': '   ',
    '费用': ' ￥ 000001.005000 ', '请求 ID': ' trimmed-id ', '渠道': ' exact channel ',
  })]));
  if (jt.channel !== 'jt') throw new Error();
  assert.equal(jt.rows[0]!.log_time, '2024-02-29 23:59:59.123456');
  assert.equal(jt.rows[0]!.input_tokens, 2147483647);
  assert.equal(jt.rows[0]!.cache_read_tokens, null);
  assert.equal(jt.rows[0]!.cost, '000001.005000');
  assert.equal(jt.rows[0]!.request_id, 'trimmed-id');
  assert.equal(jt.rows[0]!.channel, ' exact channel ');
  const myu = parseBillingCsv('myu', csvText('myu', [csvRecord('myu', { '平台日志ID': '   ', '令牌名称': '   ' })]));
  if (myu.channel !== 'myu') throw new Error();
  assert.equal(myu.rows[0]!.log_id, null);
  assert.equal(myu.rows[0]!.token_name, null);
});

test('all source schemas report the record and field without exposing rejected values or Zod errors', () => {
  const cases = [
    ['jt', '费用', 'private-amount'], ['jt', '时间', '2026-02-29 12:00:00'],
    ['myu', '额度', '1000000.000000'], ['myu', '输入tokens', ''],
    ['me', '总消耗', '1.001'], ['me', '输入消耗', '10000000000.00'], ['me', '消费结果', '   '],
  ] as const;
  for (const [channel, field, value] of cases) {
    assert.throws(() => parseBillingCsv(channel, csvText(channel, [csvRecord(channel), csvRecord(channel, { [field]: value })])), error => {
      assert.ok(error instanceof InputError);
      assert.ok(error.message.startsWith(`CSV record 2: ${field} `));
      if (value.trim()) assert.ok(!error.message.includes(value));
      return true;
    });
  }
});
