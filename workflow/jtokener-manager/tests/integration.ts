// Runs against a disposable local PostgreSQL cluster. Never uses the project's
// DB_URL and never connects to the user's billing database. Requires initdb and
// pg_ctl on PATH; run separately with pnpm run test:integration.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { sql } from 'kysely';
import { Pool } from 'pg';
import { queryBilling, type BillingReport } from '../src/billing.ts';
import { controlIds, reportFailed } from '../src/feedback.ts';
import { workflowDatabaseVariables } from '../src/config.ts';
import { createDatabase } from '../src/database.ts';

const execute = promisify(execFile);
const artifact = fileURLToPath(new URL('../workflow/jtokener-manager.alfredui/', import.meta.url));

test('PostgreSQL accounting and standalone Alfred UI actions', { timeout: 60000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-pg-'));
  const cluster = join(directory, 'db');
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const port = address.port;
  await new Promise<void>(resolve => server.close(() => resolve()));
  const url = `postgresql://workflow_test@127.0.0.1:${port}/postgres`;
  let started = false;
  let admin: Pool | undefined;
  try {
    await execute('initdb', ['-D', cluster, '-U', 'workflow_test', '-A', 'trust', '--no-locale', '--encoding=UTF8']);
    await execute('pg_ctl', ['-D', cluster, '-l', join(directory, 'server.log'), '-o', `-F -h 127.0.0.1 -p ${port} -k ${directory}`, '-w', 'start']);
    started = true;
    admin = new Pool({ connectionString: url, max: 1 });
    await admin.query(`
      CREATE TABLE public.jt_billing (log_time timestamp, type text, cost numeric(12,6));
      CREATE TABLE public.myu_billing (log_time timestamp, type text, quota numeric(12,6));
      CREATE TABLE public.me_billing (cost_time timestamp, status text, total_cost numeric(12,2));
      INSERT INTO jt_billing VALUES
        ('2026-12-08 23:59:59', '消耗', 999),
        ('2026-12-09 00:00:00', '消耗', 1.000001),
        ('2026-12-09 12:00:00', '消耗', 2.000002),
        ('2026-12-09 12:01:00', '退款', 0.300001),
        ('2026-12-09 23:59:59.999999', '消耗', 0.004999),
        ('2026-12-10 00:00:00', '消耗', 500),
        ('2026-12-09 15:00:00', '系统', 100);
      INSERT INTO myu_billing VALUES
        ('2026-12-09 00:00:00', '消费', 2.123456),
        ('2026-12-09 12:00:00', '消费', -0.1),
        ('2026-12-09 12:00:00', '系统', 999),
        ('2026-12-10 00:00:00', '消费', 500);
      INSERT INTO me_billing VALUES
        ('2026-12-09 00:00:00', 'SUCCEEDED', 100.00),
        ('2026-12-09 12:00:00', 'REFUNDED', 0),
        ('2026-12-09 12:01:00', 'REFUNDED', 25.50),
        ('2026-12-09 23:59:59.999999', 'SUCCEEDED', 0.01),
        ('2026-12-10 00:00:00', 'SUCCEEDED', 500);
      CREATE ROLE billing_reader LOGIN;
      GRANT CONNECT ON DATABASE postgres TO billing_reader;
      GRANT USAGE ON SCHEMA public TO billing_reader;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO billing_reader;
    `);
    const readerUrl = url.replace('workflow_test@', 'billing_reader@');
    await cp(artifact, join(directory, 'report.alfredui'), { recursive: true });
    const packaged = join(directory, 'report.alfredui');
    const cli = join(packaged, 'scripts/cli.mjs');
    const definitionPath = fileURLToPath(new URL('../workflow/info.plist', import.meta.url));
    const definition = JSON.parse((await execute('/usr/bin/plutil', ['-convert', 'json', '-o', '-', definitionPath])).stdout);
    const defaults = Object.fromEntries(definition.userconfigurationconfig.map((entry: any) => [entry.variable, entry.config.default]));
    for (const variable of workflowDatabaseVariables) assert.ok(variable in defaults, `Missing Workflow Configuration entry: ${variable}`);
    const env = {
      ...defaults,
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, TZ: 'America/Los_Angeles',
      JTM_DB_ENDPOINT: `127.0.0.1:${port}`, JTM_DB_USERNAME: 'billing_reader', JTM_DB_NAME: 'postgres',
    };
    const run = async (args: string[]) => JSON.parse((await execute(cli, args, { env, cwd: directory })).stdout);
    const args = ['billing', 'summary', '--start', '2026-12-09', '--end', '2026-12-09'];
    let report: BillingReport;
    await t.test('exact totals, subsecond end boundary and status-independent ME cost', async () => {
      report = await run([...args, '--output-format', 'json']);
      assert.deepEqual(report.range, { start: '2026-12-09', end: '2026-12-09' });
      assert.equal(report.totalCny, '5.971006');
      assert.deepEqual(report.channels, [
        { channel: 'jt', records: '4', refundRecords: '1', consumedCny: '3.005002', refundedCny: '0.300001', netCny: '2.705001', credits: null },
        { channel: 'myu', records: '2', refundRecords: '1', consumedCny: '2.123456', refundedCny: '0.100000', netCny: '2.023456', credits: null },
        { channel: 'me', records: '4', refundRecords: '2', consumedCny: '1.242549', refundedCny: '0', netCny: '1.242549', credits: '125.51' },
      ]);
    });
    await t.test('empty range returns three zero rows and negative refund-only ranges survive', async () => {
      const empty = await queryBilling(readerUrl, { start: '2027-01-01', end: '2027-01-01' });
      assert.equal(Number(empty.totalCny), 0);
      assert.equal(empty.channels.length, 3);
      for (const row of empty.channels) assert.equal(row.records, '0');
      await admin!.query("INSERT INTO jt_billing VALUES ('2026-12-11', '退款', 5)");
      const refunds = await queryBilling(readerUrl, { start: '2026-12-11', end: '2026-12-11' });
      assert.equal(Number(refunds.totalCny), -5);
      assert.equal(Number(refunds.channels[0]!.consumedCny), 0);
    });
    await t.test('bundled UI actions execute their real argv, restore controls and target existing IDs', async () => {
      const ui = JSON.parse(await readFile(join(packaged, 'ui.json'), 'utf8'));
      const components = new Map<string, any>();
      const scripts: any[] = [];
      function walk(value: any): void {
        if (!value || typeof value !== 'object') return;
        if (typeof value.id === 'string') {
          assert.ok(!components.has(value.id), `duplicate ID: ${value.id}`);
          components.set(value.id, value);
        }
        if (value.type === 'script') scripts.push(value);
        Object.values(value).forEach(walk);
      }
      walk(ui.window.root);
      for (const variable of workflowDatabaseVariables) {
        assert.deepEqual(ui.variablesconfig[variable], { src: 'variable', scriptenv: true });
      }
      assert.equal(ui.variablesconfig.DB_URL, undefined);
      const keyword = definition.objects.find((object: any) => object.type === 'alfred.workflow.input.keyword');
      assert.ok(keyword);
      const connection = definition.connections[keyword.uid].find((link: any) => {
        return definition.objects.some((object: any) => object.uid === link.destinationuid && object.type === 'alfred.workflow.userinterface.alfredui');
      });
      assert.ok(connection, 'Keyword must connect to the Alfred UI');
      const uiObject = definition.objects.find((object: any) => object.uid === connection.destinationuid);
      assert.equal(uiObject.config.path, 'jtokener-manager.alfredui');
      assert.ok(scripts.length > 4);
      const failed = JSON.parse(JSON.stringify(reportFailed('Example failure')));
      for (const id of Object.keys(failed.update.ids)) assert.ok(components.has(id));
      for (const script of scripts) {
        assert.equal(script.src, 'scripts/cli.mjs');
        assert.equal(script.async, true);
        const resolved = script.args.map((arg: string) => arg.replace('{value:startDate.text}', '2026-12-09').replace('{value:endDate.text}', '2026-12-09'));
        const result = await run(resolved);
        for (const id of Object.keys(result.update.ids)) assert.ok(components.has(id), `unknown update ID: ${id}`);
        for (const id of controlIds) assert.equal(result.update.ids[id].enabled, true);
        if (resolved.includes('--start')) {
          assert.equal(result.update.ids.totalAmount.text, '¥5.97');
          assert.equal(result.update.ids.jt_net.text, '¥2.71');
          assert.match(result.update.ids.meCredits.text, /125\.51 credits/);
          assert.match(result.update.ids.resultRange.text, /2026-12-09/);
        }
      }
    });
    await t.test('read-only session setting is active and only SELECT privileges are required', async () => {
      const limited = createDatabase(readerUrl);
      try {
        const { rows: [setting] } = await sql<{ default_transaction_read_only: string }>`SHOW default_transaction_read_only`.execute(limited);
        assert.equal(setting!.default_transaction_read_only, 'on');
      } finally { await limited.destroy(); }
    });
    await t.test('empty UI results are explicit and database failures clear stale amounts without exposing connection details', async () => {
      const empty = await run(['billing', 'summary', '--start', '2027-01-01', '--end', '2027-01-01', '--output-format', 'ui']);
      assert.equal(empty.update.ids.totalAmount.text, '¥0.00');
      assert.match(empty.update.ids.status.text, /No billing records/);
      await admin!.query('DROP TABLE public.me_billing');
      await assert.rejects(execute(cli, [...args, '--output-format', 'ui'], { env, cwd: directory }), (error: unknown) => {
        const failure = error as Error & { code: number; stdout: string; stderr: string };
        assert.equal(failure.code, 1);
        const result = JSON.parse(failure.stdout);
        assert.equal(result.update.ids.totalAmount.text, '—');
        assert.equal(result.update.ids.me_net.text, '—');
        for (const id of controlIds) assert.equal(result.update.ids[id].enabled, true);
        assert.ok(!failure.stdout.includes(readerUrl));
        assert.ok(!failure.stderr.includes(readerUrl));
        assert.ok(!failure.stderr.includes('billing_reader'));
        return true;
      });
    });
  } finally {
    if (admin) await admin.end();
    if (started) await execute('pg_ctl', ['-D', cluster, '-m', 'immediate', '-w', 'stop']);
    await rm(directory, { recursive: true, force: true });
  }
});
