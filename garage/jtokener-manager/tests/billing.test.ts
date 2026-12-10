import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { dateRange, presetRange } from '../src/dates.ts';
import { formatCny, formatMultiplier } from '../src/money.ts';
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
    assert.throws(() => loadDatabaseUrl(undefined, {}), /Workflow Configuration/);
    assert.throws(() => loadDatabaseUrl(join(directory, 'missing'), {}), /Unable to read/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('workflow settings build the database URL and encode credentials without URL interpretation', () => {
  const environment = {
    JTM_DB_ENDPOINT: ' 127.0.0.1:5433 ', JTM_DB_USERNAME: ' user@name ',
    JTM_DB_PASSWORD: ' p@ss%40:/?# ', JTM_DB_NAME: ' billing/token ',
    DB_URL: 'postgresql://obsolete:secret@localhost/wrong',
  };
  const url = new URL(loadDatabaseUrl(undefined, environment));
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.port, '5433');
  assert.equal(decodeURIComponent(url.username), 'user@name');
  assert.equal(decodeURIComponent(url.password), ' p@ss%40:/?# ');
  assert.equal(decodeURIComponent(url.pathname.slice(1)), 'billing/token');
  const defaults = new URL(loadDatabaseUrl(undefined, { JTM_DB_ENDPOINT: '[::1]:5432', JTM_DB_USERNAME: 'postgres' }));
  assert.equal(defaults.pathname, '/billing_token');
  assert.equal(defaults.password, '');
  for (const endpoint of ['postgresql://localhost:5432', 'user:secret@localhost:5432', 'localhost:5432/wrong', 'localhost:5432?password=secret']) {
    assert.throws(() => loadDatabaseUrl(undefined, { ...environment, JTM_DB_ENDPOINT: endpoint }), error => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /Database IP:Port/);
      assert.ok(!error.message.includes('secret'));
      return true;
    });
  }
  assert.throws(() => loadDatabaseUrl(undefined, { ...environment, JTM_DB_USERNAME: '' }), /Database Username/);
});

test('standalone environment files accept workflow settings while runtime settings take precedence', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-workflow-config-'));
  const path = join(directory, '.env');
  try {
    await writeFile(path, 'JTM_DB_ENDPOINT=localhost:5432\nJTM_DB_USERNAME=fileuser\nJTM_DB_PASSWORD=filepass\nJTM_DB_NAME=filedb\n');
    const fromFile = new URL(loadDatabaseUrl(path, {}));
    assert.equal(fromFile.username, 'fileuser');
    assert.equal(fromFile.pathname, '/filedb');
    const runtime = new URL(loadDatabaseUrl(path, { JTM_DB_ENDPOINT: 'localhost:5433', JTM_DB_USERNAME: 'runtime' }));
    assert.equal(runtime.username, 'runtime');
    assert.equal(runtime.port, '5433');
    assert.equal(runtime.password, 'filepass');
    assert.equal(runtime.pathname, '/filedb');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('built CLI handles help and rejects invalid commands with the correct output contract', async () => {
  const env = { PATH: `${dirname(process.execPath)}:/usr/bin:/bin` };
  for (const args of [[], ['--help'], ['billing', '--help'], ['billing', 'summary', '--help'], ['billing', 'import', '--help'], ['billing', 'inspect-csv', '--help']]) {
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
    ['billing', 'summary', '--channel-mappings'],
    ['--mapping-file', '/tmp/obsolete.json', 'billing', 'summary', '--preset', 'today'],
    ['billing', 'import'], ['billing', 'import', '--channel', 'jt'],
    ['billing', 'inspect-csv'], ['billing', 'inspect-csv', '--channel', 'tyy'],
    ['billing', 'inspect-csv', '--channel', 'invalid', '--file', '/tmp/example.csv'],
    ['billing', 'import', '--channel', 'invalid', '--file', '/tmp/example.csv'],
    ['billing', 'mapping', 'set'],
    ['billing', 'mapping', 'set', '--jt-channel', '"a"', '--upstream', 'jt'],
    ['billing', 'mapping', 'set', '--jt-channel', '__select__', '--upstream', 'me'],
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
    ['billing', 'summary', '--preset', 'today', '--channel-mappings', 'myu=9\nme=9'],
  ]) {
    await assert.rejects(execute(cli, [...args, '--output-format', 'ui'], { env }), (error: unknown) => {
      const result = error as Error & { code: number; stdout: string };
      assert.equal(result.code, 1);
      const response = JSON.parse(result.stdout);
      assert.equal(response.update.ids.queryButton.enabled, true);
      assert.equal(response.update.ids.totalAmount.text, '—');
      assert.equal(response.update.ids.reportRows.data.src.find((row: any) => row.uid === 'myu')['profit.text'], '—');
      assert.equal(response.update.ids.status.colour, 'systemRedColor');
      return true;
    });
  }
});


test('multipliers divide original amounts with exact rounding and handle zero cost', () => {
  assert.equal(formatMultiplier('3', '2'), '1.50×');
  assert.equal(formatMultiplier('1', '3'), '0.33×');
  assert.equal(formatMultiplier('2.01', '2'), '1.01×');
  assert.equal(formatMultiplier('-2.01', '2'), '-1.01×');
  assert.equal(formatMultiplier('2.01', '-2'), '-1.01×');
  assert.equal(formatMultiplier('-2.01', '-2'), '1.01×');
  assert.equal(formatMultiplier('0', '2'), '0.00×');
  assert.equal(formatMultiplier('1', '0.000000'), '—');
  assert.equal(formatMultiplier('9007199254740993', '900719925474099300'), '0.01×');
  assert.equal(formatMultiplier('0.000201', '0.000200'), '1.01×');
});
