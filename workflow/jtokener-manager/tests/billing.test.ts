import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { dateRange, presetRange } from '../src/dates.ts';
import { formatCny } from '../src/money.ts';
import { loadDatabaseUrl } from '../src/config.ts';

const execute = promisify(execFile);
const cli = fileURLToPath(new URL('../workflow/jtokener-manager.alfredui/scripts/cli.mjs', import.meta.url));

test('date validation rejects impossible days, reversals and SQL-shaped input', () => {
  assert.deepEqual(dateRange('2024-02-29', '2024-03-01'), { start: '2024-02-29', end: '2024-03-01' });
  for (const value of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-01', '0000-01-01', "2026-12-09' OR true--"]) {
    assert.throws(() => dateRange(value, '2026-12-31'));
  }
  assert.throws(() => dateRange('2026-12-10', '2026-12-09'), /Start date/);
});

test('presets use Shanghai midnight and handle month/year and leap-day boundaries', () => {
  const now = new Date('2026-12-31T16:00:00Z');
  assert.deepEqual(presetRange('today', now), { start: '2027-01-01', end: '2027-01-01' });
  assert.deepEqual(presetRange('yesterday', now), { start: '2026-12-31', end: '2026-12-31' });
  assert.deepEqual(presetRange('last7days', now), { start: '2026-12-26', end: '2027-01-01' });
  assert.deepEqual(presetRange('month', now), { start: '2027-01-01', end: '2027-01-01' });
  assert.deepEqual(presetRange('yesterday', new Date('2024-02-29T16:00:00Z')), { start: '2024-02-29', end: '2024-02-29' });
});

test('money formatting preserves decimal rounding, signs and large amounts', () => {
  assert.equal(formatCny('1.005000'), '¥1.01');
  assert.equal(formatCny('-1.005000'), '¥-1.01');
  assert.equal(formatCny('-0.000001'), '¥0.00');
  assert.equal(formatCny('149.771160'), '¥149.77');
  assert.equal(formatCny('9999999999999999.995'), '¥10,000,000,000,000,000.00');
});

test('configuration is explicit, environment wins and invalid secrets are not echoed', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-config-'));
  const path = join(directory, '.env');
  try {
    await writeFile(path, 'DB_URL="postgresql://file:secret@localhost/filedb"\n');
    assert.equal(loadDatabaseUrl(path, {}), 'postgresql://file:secret@localhost/filedb');
    assert.equal(loadDatabaseUrl(path, { DB_URL: 'postgresql://env:secret@localhost/envdb' }), 'postgresql://env:secret@localhost/envdb');
    assert.throws(() => loadDatabaseUrl(undefined, { DB_URL: 'secret-value' }), error => error instanceof Error && !error.message.includes('secret-value'));
    assert.throws(() => loadDatabaseUrl(undefined, {}), /Set DB_URL/);
    assert.throws(() => loadDatabaseUrl(join(directory, 'missing'), {}), /Unable to read/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('built CLI handles help and rejects invalid commands with the correct output contract', async () => {
  const env = { PATH: `${dirname(process.execPath)}:/usr/bin:/bin` };
  for (const args of [[], ['--help'], ['billing', '--help'], ['billing', 'summary', '--help']]) {
    const result = await execute(cli, args, { env });
    assert.match(result.stdout, /Usage:/);
    assert.equal(result.stderr, '');
  }
  for (const args of [
    ['billing', 'summary'],
    ['billing', 'summary', '--start', '2026-02-30', '--end', '2026-12-09'],
    ['billing', 'summary', '--preset', 'today', '--start', '2026-12-09'],
    ['billing', 'summary', '--preset', 'invalid'],
    ['billing', 'summary', '--preset', 'today', '--output-format', 'invalid'],
    ['billing', 'summary', '--preset', 'today', 'extra'],
    ['billing', 'summary', '--unknown'], ['unknown'],
  ]) {
    await assert.rejects(execute(cli, args, { env }), (error: unknown) => {
      const result = error as Error & { code: number; stdout: string; stderr: string };
      assert.equal(result.code, 1);
      assert.equal(result.stdout, '');
      assert.notEqual(result.stderr, '');
      return true;
    });
  }
  for (const args of [
    ['billing', 'summary', '--start', 'invalid', '--end', '2026-12-09'],
    ['billing', 'summary', '--preset', 'today'],
    ['billing', 'summary', '--unknown'],
  ]) {
    await assert.rejects(execute(cli, [...args, '--output-format', 'ui'], { env }), (error: unknown) => {
      const result = error as Error & { code: number; stdout: string };
      assert.equal(result.code, 1);
      const response = JSON.parse(result.stdout);
      assert.equal(response.update.ids.queryButton.enabled, true);
      assert.equal(response.update.ids.totalAmount.text, '—');
      assert.equal(response.update.ids.jt_net.text, '—');
      assert.equal(response.update.ids.status.colour, 'systemRedColor');
      return true;
    });
  }
});
