// Runs against a disposable local PostgreSQL cluster. Never uses the project's
// DB_URL and never connects to the user's billing database. Requires initdb and
// pg_ctl on PATH; run separately with pnpm run test:integration.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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
import { importBillingCsv } from '../src/import.ts';
import { csvRecord, csvText } from './csv-fixtures.ts';
import { channelKey } from '../src/mappings.ts';
import { expandTemplates } from './ui-templates.ts';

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
    await admin.query(await readFile(new URL('../migrations/001-tyy-billing.sql', import.meta.url), 'utf8'));
    await admin.query(await readFile(new URL('../migrations/002-xh-billing.sql', import.meta.url), 'utf8'));
    await admin.query(await readFile(new URL('../migrations/003-bana-billing.sql', import.meta.url), 'utf8'));
    await admin.query(`
      CREATE TABLE public.jt_billing (
        id bigserial PRIMARY KEY, log_time timestamp, type text, username text, token_name text, group_name text,
        model text, channel text, stream text, input_tokens integer, output_tokens integer, cache_read_tokens integer,
        cache_write_tokens integer, cost numeric(12,6), duration text, ip text, request_id text, detail text,
        UNIQUE (request_id, log_time)
      );
      CREATE TABLE public.myu_billing (
        id bigserial PRIMARY KEY, log_time timestamp, log_id text, username text, token_name text, group_name text,
        type text, model text, input_tokens integer, input_tokens_uncached integer, output_tokens integer,
        cache_hit_tokens integer, cache_creation_tokens integer, quota numeric(12,6), UNIQUE (log_id, log_time)
      );
      CREATE TABLE public.me_billing (
        id bigserial PRIMARY KEY, request_id text UNIQUE, api_key text, endpoint text, input_cost numeric(12,2),
        output_cost numeric(12,2), total_cost numeric(12,2), cost_time timestamp, status text, reason text
      );
      INSERT INTO jt_billing (log_time,type,cost) VALUES
        ('2026-12-08 23:59:59', '消耗', 999),
        ('2026-12-09 00:00:00', '消耗', 1.000001),
        ('2026-12-09 12:00:00', '消耗', 2.000002),
        ('2026-12-09 12:01:00', '退款', 0.300001),
        ('2026-12-09 23:59:59.999999', '消耗', 0.004999),
        ('2026-12-10 00:00:00', '消耗', 500),
        ('2026-12-09 15:00:00', '系统', 100);
      INSERT INTO myu_billing (log_time,type,quota) VALUES
        ('2026-12-09 00:00:00', '消费', 2.123456),
        ('2026-12-09 12:00:00', '消费', -0.1),
        ('2026-12-09 12:00:00', '系统', 999),
        ('2026-12-10 00:00:00', '消费', 500);
      INSERT INTO me_billing (cost_time,status,total_cost) VALUES
        ('2026-12-09 00:00:00', 'SUCCEEDED', 100.00),
        ('2026-12-09 12:00:00', 'REFUNDED', 0),
        ('2026-12-09 12:01:00', 'REFUNDED', 25.50),
        ('2026-12-09 23:59:59.999999', 'SUCCEEDED', 0.01),
        ('2026-12-10 00:00:00', 'SUCCEEDED', 500);
      CREATE ROLE billing_reader LOGIN;
      GRANT CONNECT ON DATABASE postgres TO billing_reader;
      GRANT USAGE ON SCHEMA public TO billing_reader;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO billing_reader;
      CREATE ROLE billing_importer LOGIN;
      GRANT CONNECT ON DATABASE postgres TO billing_importer;
      GRANT USAGE ON SCHEMA public TO billing_importer;
      GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO billing_importer;
      GRANT DELETE ON public.tyy_billing TO billing_importer;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO billing_importer;
    `);
    const readerUrl = url.replace('workflow_test@', 'billing_reader@');
    await cp(artifact, join(directory, 'report.alfredui'), { recursive: true });
    const packaged = join(directory, 'report.alfredui');
    const cli = join(packaged, 'scripts/cli.mjs');
    const uiCli = join(packaged, 'scripts/ui.mjs');
    const definitionPath = fileURLToPath(new URL('../workflow/info.plist', import.meta.url));
    const definition = JSON.parse((await execute('/usr/bin/plutil', ['-convert', 'json', '-o', '-', definitionPath])).stdout);
    const defaults = Object.fromEntries(definition.userconfigurationconfig.map((entry: any) => [entry.variable, entry.config.default]));
    for (const variable of workflowDatabaseVariables) assert.ok(variable in defaults, `Missing Workflow Configuration entry: ${variable}`);
    const env = {
      ...defaults,
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, TZ: 'America/Los_Angeles',
      JTM_CHANNEL_MAPPINGS: defaults.JTM_CHANNEL_MAPPINGS ?? '',
      JTM_DB_ENDPOINT: `127.0.0.1:${port}`, JTM_DB_USERNAME: 'billing_reader', JTM_DB_NAME: 'postgres',
    };
    const run = async (args: string[]) => JSON.parse((await execute(cli, args, { env, cwd: directory })).stdout);
    const args = ['billing', 'summary', '--start', '2026-12-09', '--end', '2026-12-09'];
    let report: BillingReport;
    await t.test('existing reports remain usable before the TYY migration', async () => {
      await admin!.query('ALTER TABLE tyy_billing RENAME TO tyy_billing_pending');
      try {
        const report = await queryBilling(readerUrl, { start: '2026-12-09', end: '2026-12-09' });
        assert.equal(report.revenueCny, '2.705001');
        assert.equal(report.channels.find(row => row.channel === 'tyy')!.records, '0');
      } finally {
        await admin!.query('ALTER TABLE tyy_billing_pending RENAME TO tyy_billing');
      }
    });
    await t.test('exact totals, subsecond end boundary and status-independent ME cost', async () => {
      report = await run([...args, '--output-format', 'json']);
      assert.deepEqual(report.range, { start: '2026-12-09', end: '2026-12-09' });
      assert.equal(report.revenueCny, '2.705001');
      assert.equal(report.costCny, '3.266005');
      assert.equal(report.profitCny, null);
      assert.equal(report.unmapped.records, '4');
      assert.deepEqual(report.channels, [
        { channel: 'jt', records: '4', refundRecords: '1', consumedCny: '3.005002', refundedCny: '0.300001', netCny: '2.705001', credits: null },
        { channel: 'myu', records: '2', refundRecords: '1', consumedCny: '2.123456', refundedCny: '0.100000', netCny: '2.023456', credits: null },
        { channel: 'me', records: '4', refundRecords: '2', consumedCny: '1.242549', refundedCny: '0', netCny: '1.242549', credits: '125.51' },
        { channel: 'tyy', records: '0', refundRecords: '0', consumedCny: '0', refundedCny: '0', netCny: '0', credits: null },
        { channel: 'xh', records: '0', refundRecords: '0', consumedCny: '0', refundedCny: '0', netCny: '0', credits: null },
        { channel: 'bana', records: '0', refundRecords: '0', consumedCny: '0', refundedCny: '0', netCny: '0', credits: null },
      ]);
    });
    await t.test('empty range returns six zero rows and negative refund-only ranges survive', async () => {
      const empty = await queryBilling(readerUrl, { start: '2027-01-01', end: '2027-01-01' });
      assert.equal(Number(empty.revenueCny), 0);
      assert.equal(empty.channels.length, 6);
      for (const row of empty.channels) assert.equal(row.records, '0');
      const emptyUI = await run(['billing', 'summary', '--start', '2027-01-01', '--end', '2027-01-01', '--output-format', 'ui']);
      assert.equal(emptyUI.update.ids.profitAmount.text, '—');
      assert.ok(emptyUI.update.ids.reportRows.data.src.every((row: any) => row['multiplier.text'] === '倍率 —'));
      assert.equal(emptyUI.update.ids.reportRows.data.src.find((row: any) => row.uid === 'myu')['revenue.text'], '无记录');
      assert.equal(emptyUI.update.ids.reportRows.data.src.find((row: any) => row.uid === 'myu')['cost.text'], '无记录');
      assert.equal(emptyUI.update.ids.reportRows.data.src.find((row: any) => row.uid === 'myu')['profit.text'], '—');
      await admin!.query("INSERT INTO jt_billing (log_time,type,cost) VALUES ('2026-12-11', '退款', 5)");
      const refunds = await queryBilling(readerUrl, { start: '2026-12-11', end: '2026-12-11' });
      assert.equal(Number(refunds.revenueCny), -5);
      assert.equal(Number(refunds.channels[0]!.consumedCny), 0);
      const mappedRefunds = await queryBilling(readerUrl, refunds.range, [{ channel: null, upstream: 'myu' }]);
      assert.equal(Number(mappedRefunds.profitCny), -5);
      await admin!.query("INSERT INTO jt_billing (log_time,type,channel,cost) VALUES ('2026-12-13','消耗','zero-net',5), ('2026-12-13','退款','zero-net',5)");
      const cancelled = await queryBilling(readerUrl, { start: '2026-12-13', end: '2026-12-13' });
      assert.equal(Number(cancelled.unmapped.revenueCny), 0);
      assert.equal(cancelled.unmapped.records, '2');
      assert.equal(cancelled.profitCny, null); // Zero money is not proof that mappings are complete.
      const cancelledUI = await run(['billing', 'summary', '--start', '2026-12-13', '--end', '2026-12-13', '--output-format', 'ui']);
      assert.equal(cancelledUI.update.ids.reportRows.data.src.find((row: any) => row.uid === 'unmapped')['revenue.text'], '¥0.00');
      assert.equal(cancelledUI.update.ids.profitAmount.text, '—');
      assert.match(cancelledUI.update.ids.mappedProfit.text, /收入仅含已映射部分/);
    });
    await t.test('static multiline configuration reassigns IDs, leaves legacy names unmapped and counts each upstream cost once', async () => {
      const names = ['#101 MYU A', '#102 MYU B', '#103 ME C'];
      await admin!.query("UPDATE jt_billing SET channel = CASE WHEN cost=1.000001 THEN $1 WHEN cost IN (2.000002,0.300001) THEN $2 ELSE $3 END WHERE log_time::date='2026-12-09'", names);
      assert.equal((await run(args)).unmapped.channelCount, 3);
      env.JTM_CHANNEL_MAPPINGS = 'myu=101,102\r\nme=#103\r\ntyy=';
      const mapped = await run(args);
      assert.equal(mapped.upstreams[0].revenueCny, '2.700002');
      assert.equal(mapped.upstreams[0].costCny, '2.023456');
      assert.equal(mapped.upstreams[0].profitCny, '0.676546');
      assert.equal(mapped.upstreams[1].profitCny, '-1.237550');
      assert.equal(mapped.profitCny, '-0.561004');
      const complete = await run([...args, '--output-format', 'ui']);
      assert.equal(complete.update.ids.profitAmount.text, '¥-0.56');
      const reassigned = await run([...args, '--channel-mappings', 'myu=102\nme=101,103']);
      assert.equal(reassigned.upstreams[0].revenueCny, '1.700001');
      assert.equal(reassigned.upstreams[1].revenueCny, '1.005000');
      assert.equal(reassigned.profitCny, '-0.561004');
      const unmapped = await run([...args, '--channel-mappings', 'myu=102\nme=103', '--output-format', 'ui']);
      assert.equal(unmapped.update.ids.profitAmount.text, '—');
      assert.equal(unmapped.update.ids.status.hidden, true);
      assert.equal(unmapped.update.ids.status.text, '');
      const myuRow = unmapped.update.ids.reportRows.data.src.find((row: any) => row.uid === 'myu');
      assert.match(myuRow['records.text'], /渠道$/);
      assert.match(myuRow['revenueRecords.text'], /笔$/);
      assert.match(myuRow['costRecords.text'], /笔$/);
      const blank = await run([...args, '--channel-mappings', '']);
      assert.equal(blank.unmapped.channelCount, 3);
      const empty = await run(['billing', 'summary', '--start', '2027-01-01', '--end', '2027-01-01', '--channel-mappings', 'myu=101,999']);
      assert.equal(empty.profitCny, '0.0000');
      assert.ok(empty.jtChannels.some((row: any) => row.channelId === '999' && row.upstream === 'myu' && row.records === '0'));
      assert.ok(empty.jtChannels.some((row: any) => row.name === null && row.upstream === null));
      const invalid = JSON.parse((await execute(uiCli, [...args, '--channel-mappings', 'myu=101\nme=00101', '--output-format', 'ui'], { env, cwd: directory })).stdout);
      assert.match(invalid.update.ids.status.text, /渠道映射第 2 行/);
      assert.equal(invalid.update.ids.totalAmount.text, '—');
      assert.equal(invalid.update.ids.mappingChannel.data.src.length, 0);
      // Old file settings are ignored, and the file stays untouched.
      const legacy = join(directory, 'legacy.json');
      await writeFile(legacy, '{invalid legacy file');
      const withLegacy = JSON.parse((await execute(cli, args, { env: { ...env, JTM_MAPPING_FILE: legacy }, cwd: directory })).stdout);
      assert.equal(withLegacy.profitCny, '-0.561004');
      assert.equal(await readFile(legacy, 'utf8'), '{invalid legacy file');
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
      walk(expandTemplates(ui.window.root, ui.templates));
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
      assert.ok(scripts.length >= 4);
      assert.deepEqual(ui.variablesconfig.JTM_CHANNEL_MAPPINGS, { src: 'variable', scriptenv: true });
      assert.equal(ui.variablesconfig.JTM_MAPPING_FILE, undefined);
      for (const id of ['mapMyuButton', 'mapMeButton', 'mapTyyButton', 'unmapButton']) assert.ok(!components.has(id));
      const mappingConfig = definition.userconfigurationconfig.find((entry: any) => entry.variable === 'JTM_CHANNEL_MAPPINGS');
      assert.equal(mappingConfig.type, 'textarea');
      assert.equal(mappingConfig.config.default, '');
      assert.equal(mappingConfig.label, '渠道映射');
      const failed = JSON.parse(JSON.stringify(reportFailed('Example failure')));
      for (const id of Object.keys(failed.update.ids)) assert.ok(components.has(id));
      for (const script of scripts.filter(script => script.args[1] === 'summary')) {
        assert.equal(script.src, 'scripts/ui.mjs');
        assert.equal(script.async, true);
        const resolved = script.args.map((arg: string) => arg.replace('{value:startDate.text}', '2026-12-09').replace('{value:endDate.text}', '2026-12-09'));
        const result = JSON.parse((await execute(uiCli, resolved, { env, cwd: directory })).stdout);
        for (const id of Object.keys(result.update.ids)) assert.ok(components.has(id), `unknown update ID: ${id}`);
        for (const id of controlIds) assert.equal(result.update.ids[id].enabled, true);
        if (resolved.includes('--start')) {
          assert.equal(result.update.ids.totalAmount.text, '¥2.71');
          assert.equal(result.update.ids.reportRows.data.src.find((row: any) => row.uid === 'myu')['cost.text'], '¥2.02');
          assert.match(result.update.ids.meCredits.text, /125\.51 积分/);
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
    const writerUrl = url.replace('workflow_test@', 'billing_importer@');
    await t.test('imports all channels with exact decimals and skips duplicates, including NULL MYU log IDs', async () => {
      for (const channel of ['jt', 'myu', 'me'] as const) {
        const record = csvRecord(channel);
        const rows = channel === 'jt'
          ? [record, record, csvRecord('jt', { '请求 ID': 'recharge-test', '类型': '充值', '费用': '', '输入 Token': '', '输出 Token': '', '缓存读取': '', '缓存写入': '' })]
          : channel === 'myu'
          ? [record, csvRecord('myu', { '平台日志ID': '', '类型': '系统', '额度': '¥0.086687', '令牌名称': '' })]
          : [record, record];
        const file = join(directory, `${channel} billing.csv`);
        await writeFile(file, csvText(channel, rows));
        const first = await importBillingCsv(writerUrl, channel, file);
        assert.equal(first.inserted, channel === 'me' ? 1 : 2);
        const second = await importBillingCsv(writerUrl, channel, file);
        assert.equal(second.inserted, 0);
        assert.equal(second.skipped, rows.length);
      }
      const report = await queryBilling(readerUrl, { start: '2026-12-12', end: '2026-12-12' });
      assert.equal(report.revenueCny, '1.005000');
      assert.equal(report.channels[0]!.netCny, '1.005000');
      assert.equal(report.channels[1]!.netCny, '-0.500000');
      assert.equal(report.channels[2]!.netCny, '0.252450');
      const { rows: [stored] } = await admin!.query("SELECT detail, input_tokens FROM jt_billing WHERE request_id='jt-test'");
      assert.equal(stored.detail, 'quoted, "detail"\nsecond line');
      assert.equal(stored.input_tokens, 12);
      const { rows: [recharge] } = await admin!.query("SELECT cost, input_tokens FROM jt_billing WHERE request_id='recharge-test'");
      assert.equal(recharge.cost, null);
      assert.equal(recharge.input_tokens, null);
    });
    await t.test('concurrent NULL-ID MYU imports do not duplicate system records', async () => {
      const file = join(directory, 'concurrent.csv');
      await writeFile(file, csvText('myu', [csvRecord('myu', { '平台日志ID': '', '用户名': 'concurrent-user', '类型': '系统' })]));
      const results = await Promise.all([importBillingCsv(writerUrl, 'myu', file), importBillingCsv(writerUrl, 'myu', file)]);
      assert.equal(results.reduce((sum, result) => sum + result.inserted, 0), 1);
    });
    await t.test('same JT request can retain a later refund and overlapping imports add only new records', async () => {
      const file = join(directory, 'overlap.csv');
      await writeFile(file, csvText('jt', [csvRecord('jt'), csvRecord('jt', { '时间': '2026-12-12 12:01:00', '类型': '退款', '费用': '¥0.500000' })]));
      const result = await importBillingCsv(writerUrl, 'jt', file);
      assert.deepEqual(result, { channel: 'jt', records: 2, inserted: 1, skipped: 1 });
    });
    await t.test('later batch failure rolls back earlier inserts and a read-only account cannot import', async () => {
      const file = join(directory, 'rollback.csv');
      await admin!.query("ALTER TABLE me_billing ADD CONSTRAINT reject_test_import CHECK (endpoint <> 'reject-import')");
      const records = Array.from({ length: 251 }, (_, index) => csvRecord('me', {
        '任务 / 请求ID': `rollback-${index}`, '消费接口': index === 250 ? 'reject-import' : '/test',
      }));
      await writeFile(file, csvText('me', records));
      await assert.rejects(importBillingCsv(writerUrl, 'me', file));
      const { rows: [row] } = await admin!.query("SELECT count(*) FROM me_billing WHERE request_id LIKE 'rollback-%'");
      assert.equal(row.count, '0');
      await assert.rejects(importBillingCsv(readerUrl, 'me', file));
      await admin!.query('ALTER TABLE me_billing DROP CONSTRAINT reject_test_import');
    });
    await t.test('native file-dialog callback passes actual picker value and file path to the standalone import CLI', async () => {
      const ui = JSON.parse(await readFile(join(packaged, 'ui.json'), 'utf8'));
      let importButton: any;
      const components = new Map<string, any>();
      function walk(value: any): void {
        if (!value || typeof value !== 'object') return;
        if (value.id) components.set(value.id, value);
        if (value.id === 'importButton') importButton = value;
        Object.values(value).forEach(walk);
      }
      walk(expandTemplates(ui.window.root, ui.templates));
      assert.deepEqual(components.get('importChannel').items.map((item: any) => item.value), ['jt', 'myu', 'me', 'tyy', 'xh', 'bana']);
      const dialog = importButton.events[0].action.src.opendialog;
      assert.equal(dialog.multiselect, false);
      assert.equal(dialog.setvariable, 'import_file');
      assert.deepEqual(dialog.filetypes, ['public.comma-separated-values-text', 'org.openxmlformats.spreadsheetml.sheet']);
      const callback = dialog.action.find((action: any) => action.type === 'script');
      assert.equal(callback.src, 'scripts/ui.mjs');
      const file = join(directory, '账单 "with spaces".csv');
      await writeFile(file, csvText('jt', [csvRecord('jt', { '请求 ID': 'ui-import' })]));
      const replacements: Record<string, string> = {
        '{value:importChannel.selected.value}': 'jt', '{var:import_file}': file,
        '{value:startDate.text}': '2026-12-09', '{value:endDate.text}': '2026-12-09',
      };
      const inspectArgs = callback.args.map((arg: string) => replacements[arg] ?? arg);
      const preview = JSON.parse((await execute(uiCli, inspectArgs, { env, cwd: directory })).stdout);
      assert.equal(preview.variables.import_ready_file, file);
      assert.equal(preview.update.ids.importPeriod.selected, 'all');
      replacements['{var:import_ready_file}'] = preview.variables.import_ready_file;
      replacements['{value:importPeriod.selected.value}'] = 'all';
      const submit = components.get('importConfirmButton').events[0].action.find((action: any) => action.type === 'script');
      const actualArgs = submit.args.map((arg: string) => replacements[arg] ?? arg);
      const importEnv = { ...env, JTM_DB_USERNAME: 'billing_importer' };
      const result = JSON.parse((await execute(uiCli, actualArgs, { env: importEnv, cwd: directory })).stdout);
      assert.match(result.update.ids.importStatus.text, /共 1 笔，已导入 1 笔/);
      assert.equal(result.update.ids.totalAmount.text, '¥2.71');
      for (const id of controlIds) assert.equal(result.update.ids[id].enabled, true);
      for (const id of Object.keys(result.update.ids)) assert.ok(components.has(id));
      const repeat = JSON.parse((await execute(uiCli, actualArgs, { env: importEnv, cwd: directory })).stdout);
      assert.match(repeat.update.ids.importStatus.text, /已导入 0 笔.*跳过 1 笔重复记录/);
      const jsonArgs = [...actualArgs];
      jsonArgs[jsonArgs.indexOf('--output-format') + 1] = 'json';
      const json = JSON.parse((await execute(cli, jsonArgs, { env: importEnv, cwd: directory })).stdout);
      assert.deepEqual(json, { channel: 'jt', records: 1, inserted: 0, skipped: 1 });
      const failed = JSON.parse((await execute(uiCli, actualArgs, { env, cwd: directory })).stdout);
      assert.match(failed.update.ids.importStatus.text, /CSV 导入失败/);
      for (const id of controlIds) assert.equal(failed.update.ids[id].enabled, true);
    });
    await t.test('TYY replaces one period, preserves identical rows, maps revenue and rolls back later failures', async () => {
      const file = join(directory, 'tyy periods.csv');
      const record = csvRecord('tyy');
      const other = csvRecord('tyy', { '账期': '202611', '应付金额': '2.500000' });
      await writeFile(file, csvText('tyy', [record, record, other]));
      await assert.rejects(importBillingCsv(writerUrl, 'tyy', file), /Select a TYY billing period/);
      await assert.rejects(importBillingCsv(writerUrl, 'tyy', file, '202610'), /no records/);
      assert.deepEqual(await importBillingCsv(writerUrl, 'tyy', file, '202612'), {
        channel: 'tyy', billingPeriod: '202612', records: 2, inserted: 2, skipped: 0, replaced: 0,
      });
      const repeated = await importBillingCsv(writerUrl, 'tyy', file, '202612');
      assert.equal(repeated.replaced, 2);
      assert.equal(repeated.inserted, 2);
      await importBillingCsv(writerUrl, 'tyy', file, '202611');
      const summary = await queryBilling(readerUrl, { start: '2026-11-30', end: '2026-11-30' });
      assert.equal(summary.channels.find(row => row.channel === 'tyy')!.netCny, '18.900000');
      assert.equal(summary.channels.find(row => row.channel === 'tyy')!.records, '3');
      const december = await queryBilling(readerUrl, { start: '2026-12-01', end: '2026-12-31' });
      assert.equal(december.channels.find(row => row.channel === 'tyy')!.records, '0');
      await admin!.query("INSERT INTO jt_billing (log_time,type,channel,cost) VALUES ('2026-11-30 19:00:00','消耗','#55 TYY',30)");
      const mapped = await queryBilling(readerUrl, { start: '2026-11-30', end: '2026-11-30' }, [{ channel: '#55', upstream: 'tyy' }]);
      assert.equal(mapped.upstreams.find(row => row.upstream === 'tyy')!.profitCny, '11.100000');
      assert.equal(mapped.profitCny, '11.100000');
      const stored = await admin!.query("SELECT specification, usage_quantity FROM tyy_billing WHERE billing_period='202612'");
      assert.equal(stored.rows[0].specification, record['规格']);
      assert.equal(stored.rows[0].usage_quantity, '250.125000');
      // A failure in batch two restores both the old period and batch one.
      await admin!.query("ALTER TABLE tyy_billing ADD CONSTRAINT reject_tyy_test CHECK (resource_name <> 'reject-import')");
      const failing = Array.from({ length: 251 }, (_, i) => csvRecord('tyy', { '资源名称': i === 250 ? 'reject-import' : '-' }));
      await writeFile(file, csvText('tyy', failing));
      await assert.rejects(importBillingCsv(writerUrl, 'tyy', file, '202612'));
      const counts = await admin!.query('SELECT billing_period,count(*) FROM tyy_billing GROUP BY billing_period ORDER BY billing_period');
      assert.deepEqual(counts.rows, [{ billing_period: '202611', count: '1' }, { billing_period: '202612', count: '2' }]);
      await admin!.query('ALTER TABLE tyy_billing DROP CONSTRAINT reject_tyy_test');
      await writeFile(file, csvText('tyy', [record]));
      await assert.rejects(importBillingCsv(readerUrl, 'tyy', file, '202612'));
      const concurrent = await Promise.all([importBillingCsv(writerUrl, 'tyy', file, '202612'), importBillingCsv(writerUrl, 'tyy', file, '202612')]);
      // Either request may acquire the database lock first.
      assert.deepEqual(concurrent.map(result => result.replaced).sort(), [1, 2]);
      assert.equal((await admin!.query("SELECT count(*) FROM tyy_billing WHERE billing_period='202612'")).rows[0].count, '1');
    });
    await t.test('TYY file inspection supplies actual periods to the UI import and mapping actions', async () => {
      const definition = JSON.parse(await readFile(join(packaged, 'ui.json'), 'utf8'));
      const components = new Map<string, any>();
      function walk(value: any): void {
        if (!value || typeof value !== 'object') return;
        if (value.id) components.set(value.id, value);
        Object.values(value).forEach(walk);
      }
      walk(expandTemplates(definition.window.root, definition.templates));
      const file = join(directory, 'tyy UI.csv');
      const record = csvRecord('tyy', { '账期': '202701', '消费时间': '2027-01-02 01:00:00 - 2027-01-02 01:59:59' });
      await writeFile(file, csvText('tyy', [record, record, csvRecord('tyy', { '账期': '202702' })]));
      const values: Record<string, string> = {
        '{var:import_file}': file, '{value:importChannel.selected.value}': 'tyy',
        '{value:startDate.text}': '2027-01-02', '{value:endDate.text}': '2027-01-02',
      };
      const dialog = components.get('importButton').events[0].action.src.opendialog;
      const callback = dialog.action.find((a: any) => a.type === 'script');
      const inspectArgs = callback.args.map((arg: string) => values[arg] ?? arg);
      const preview = JSON.parse((await execute(uiCli, inspectArgs, { env, cwd: directory })).stdout);
      assert.deepEqual(preview.update.ids.importPeriod.items.map((i: any) => i.value), ['202702', '202701']);
      values['{var:import_ready_file}'] = preview.variables.import_ready_file;
      values['{value:importPeriod.selected.value}'] = '202701';
      const submit = components.get('importConfirmButton').events[0].action.find((a: any) => a.type === 'script');
      const actualArgs = submit.args.map((arg: string) => values[arg] ?? arg);
      const importEnv = { ...env, JTM_DB_USERNAME: 'billing_importer' };
      const result = JSON.parse((await execute(uiCli, actualArgs, { env: importEnv, cwd: directory })).stdout);
      assert.match(result.update.ids.importStatus.text, /TYY 202701：已替换 0 笔旧记录，导入 2 笔/);
      assert.equal(result.update.ids.reportRows.data.src.find((row: any) => row.uid === 'tyy')['cost.text'], '¥16.40');
      const mapped = JSON.parse((await execute(uiCli, ['billing', 'summary', '--start', '2027-01-02', '--end', '2027-01-02', '--output-format', 'ui'], { env: { ...env, JTM_CHANNEL_MAPPINGS: 'tyy=55' }, cwd: directory })).stdout);
      assert.ok(mapped.update.ids.mappingChannel.data.src.some((item: any) => item['mappingText.text'].includes('#55 TYY → TYY')));
      for (const id of Object.keys(result.update.ids)) assert.ok(components.has(id), id);
      const invalid = JSON.parse((await execute(uiCli, ['billing', 'inspect-csv', '--channel', 'tyy', '--file', '/missing', '--output-format', 'ui'], { env })).stdout);
      assert.match(invalid.update.ids.importStatus.text, /无法读取/);
      // Keep later empty-range scenarios isolated from these synthetic imports.
      await admin!.query("DELETE FROM tyy_billing WHERE billing_period IN ('202701','202702')");
    });
    await t.test('CSV channel IDs join across renames, retain original text and stay distinct from other IDs', async () => {
      const file = join(directory, 'channel-ids.csv');
      await writeFile(file, csvText('jt', [
        csvRecord('jt', { '时间': '2026-12-20 10:00:00', '渠道': '#9 To 文本模型', '费用': '1', '请求 ID': 'id-old' }),
        csvRecord('jt', { '时间': '2026-12-20 11:00:00', '渠道': '#9 Renamed', '类型': '退款', '费用': '0.25', '请求 ID': 'id-new' }),
        csvRecord('jt', { '时间': '2026-12-20 12:00:00', '渠道': '#10 Renamed', '费用': '0.5', '请求 ID': 'id-other' }),
      ]));
      await importBillingCsv(url, 'jt', file);
      const summaryArgs = ['billing', 'summary', '--start', '2026-12-20', '--end', '2026-12-20'];
      const before = await run(summaryArgs);
      assert.equal(before.unmapped.channelCount, 2);
      assert.equal(before.unmapped.records, '3');
      assert.deepEqual(before.jtChannels.find((row: any) => row.channelId === '9'), {
        channelId: '9', name: '#9 Renamed', records: '2', lastSeen: '2026-12-20 11:00:00', upstream: null,
      });
      const mapped = await run([...summaryArgs, '--channel-mappings', 'myu=9']);
      assert.equal(mapped.upstreams[0].revenueCny, '0.750000');
      assert.equal(mapped.upstreams[0].revenueRecords, '2');
      assert.equal(mapped.unmapped.channelCount, 1);
      assert.equal(mapped.unmapped.revenueCny, '0.500000');
      const uiResult = await run([...summaryArgs, '--channel-mappings', 'myu=9', '--output-format', 'ui']);
      const items = uiResult.update.ids.mappingChannel.data.src.filter((item: any) => item.uid === channelKey('#9'));
      assert.equal(items.length, 1);
      assert.match(items[0]['mappingText.text'], /#9 Renamed → MYU · 2 笔记录/);
      const stored = await admin!.query("SELECT channel FROM jt_billing WHERE request_id='id-old'");
      assert.equal(stored.rows[0].channel, '#9 To 文本模型');

    });
    await t.test('XH uses timestamp identity, excludes unfreeze, maps cost and rolls back later batch failures', async () => {
      const file = join(directory, 'XH billing.csv');
      const row = csvRecord('xh', { '时间': '2026/12/21 00:00:00' });
      const release = csvRecord('xh', { '时间': '2026/12/21 23:59:59', '类型': 'unfreeze', '金额': '+⚡50.00', '说明': '退款: 上游失败 (test)' });
      await writeFile(file, csvText('xh', [row, row, release]));
      assert.deepEqual(await importBillingCsv(writerUrl, 'xh', file), { channel: 'xh', records: 3, inserted: 2, skipped: 1 });
      // Different payload at the same timestamp does not overwrite history.
      await writeFile(file, csvText('xh', [{ ...row, '金额': '-⚡99' }, release]));
      assert.equal((await importBillingCsv(writerUrl, 'xh', file)).inserted, 0);
      const summary = await queryBilling(readerUrl, { start: '2026-12-21', end: '2026-12-21' });
      assert.deepEqual(summary.channels.find(r => r.channel === 'xh'), {
        channel: 'xh', records: '2', refundRecords: '1', consumedCny: '4.330000', refundedCny: '0', netCny: '4.330000', credits: null,
      });
      const unfreezeOnly = await queryBilling(readerUrl, { start: '2026-12-22', end: '2026-12-22' });
      assert.equal(unfreezeOnly.channels.find(r => r.channel === 'xh')!.records, '0');
      await admin!.query("INSERT INTO jt_billing (log_time,type,channel,cost) VALUES ('2026-12-21 01:00:00','消耗','#88 XH',10)");
      const mapped = await run(['billing', 'summary', '--start', '2026-12-21', '--end', '2026-12-21', '--channel-mappings', 'xh=88']);
      assert.equal(mapped.profitCny, '5.670000');
      assert.equal(mapped.upstreams.find((r: any) => r.upstream === 'xh').costCny, '4.330000');
      const stored = (await admin!.query("SELECT model,detail FROM xh_billing WHERE log_time='2026-12-21 00:00:00'")).rows[0];
      assert.equal(stored.model, '');
      assert.equal(stored.detail, row['说明']);
      // The second batch fails, so none of the first 250 records are stored.
      await admin!.query("ALTER TABLE xh_billing ADD CONSTRAINT reject_xh_test CHECK (detail <> 'reject-import')");
      const rows = Array.from({ length: 251 }, (_, i) => csvRecord('xh', {
        '时间': `2026/12/23 ${String(Math.floor(i/3600)).padStart(2,'0')}:${String(Math.floor(i/60)%60).padStart(2,'0')}:${String(i%60).padStart(2,'0')}`,
        '说明': i === 250 ? 'reject-import' : 'normal',
      }));
      await writeFile(file, csvText('xh', rows));
      await assert.rejects(importBillingCsv(writerUrl, 'xh', file));
      assert.equal((await admin!.query("SELECT count(*) FROM xh_billing WHERE log_time::date='2026-12-23'")).rows[0].count, '0');
      await admin!.query('ALTER TABLE xh_billing DROP CONSTRAINT reject_xh_test');
      await writeFile(file, csvText('xh', [csvRecord('xh', { '时间': '2026/12/24 12:00:00' })]));
      const concurrent = await Promise.all([importBillingCsv(writerUrl, 'xh', file), importBillingCsv(writerUrl, 'xh', file)]);
      assert.equal(concurrent.reduce((sum,r)=>sum+r.inserted,0), 1);
      await assert.rejects(importBillingCsv(readerUrl, 'xh', file));
      const uiResult = await run(['billing','summary','--start','2026-12-21','--end','2026-12-21','--channel-mappings','xh=88','--output-format','ui']);
      assert.equal(uiResult.update.ids.reportRows.data.src.find((row: any) => row.uid === 'xh')['cost.text'], '¥4.33');
      assert.equal(uiResult.update.ids.reportRows.data.src.find((row: any) => row.uid === 'xh')['profit.text'], '¥5.67');
      assert.equal(uiResult.update.ids.reportRows.data.src.find((row: any) => row.uid === 'xh')['multiplier.text'], '倍率 2.31×');
    });
    await t.test('XH unfreeze-only dates have records and zero cost; pending migration does not break old reports', async () => {
      const file = join(directory, 'XH unfreeze.csv');
      await writeFile(file, csvText('xh', [csvRecord('xh', { '时间': '2026/12/22 12:00:00', '类型': 'unfreeze', '金额': '+⚡100' })]));
      await importBillingCsv(writerUrl, 'xh', file);
      const summary = await queryBilling(readerUrl, { start:'2026-12-22', end:'2026-12-22' });
      assert.equal(summary.channels.find(r=>r.channel==='xh')!.records,'1');
      assert.equal(Number(summary.channels.find(r=>r.channel==='xh')!.netCny),0);
      await admin!.query('ALTER TABLE xh_billing RENAME TO xh_billing_pending');
      try {
        const report = await queryBilling(readerUrl, { start:'2026-12-21', end:'2026-12-21' });
        assert.equal(report.channels.find(r=>r.channel==='xh')!.records,'0');
      } finally { await admin!.query('ALTER TABLE xh_billing_pending RENAME TO xh_billing'); }
    });
    await t.test('Bana Excel imports paired refunds, skips identical records and runs the real native dialog callback', async () => {
      const file = join(directory, 'Bana balance.xlsx');
      await cp(new URL('./fixtures/bana-extra-columns.xlsx', import.meta.url), file);
      const definition = JSON.parse(await readFile(join(packaged, 'ui.json'), 'utf8'));
      const components = new Map<string, any>();
      function walk(value: any): void {
        if (!value || typeof value !== 'object') return;
        if (value.id) components.set(value.id, value);
        Object.values(value).forEach(walk);
      }
      walk(expandTemplates(definition.window.root, definition.templates));
      const dialog = components.get('importButton').events[0].action.src.opendialog;
      assert.ok(dialog.filetypes.includes('org.openxmlformats.spreadsheetml.sheet'));
      const values: Record<string, string> = {
        '{value:importChannel.selected.value}': 'bana', '{var:import_file}': file,
        '{value:startDate.text}': '2026-12-26', '{value:endDate.text}': '2026-12-26',
      };
      const previewAction = dialog.action.find((a: any)=>a.type==='script');
      const preview = JSON.parse((await execute(uiCli,previewAction.args.map((arg: string)=>values[arg]??arg),{env,cwd:directory})).stdout);
      values['{var:import_ready_file}'] = preview.variables.import_ready_file;
      values['{value:importPeriod.selected.value}'] = preview.update.ids.importPeriod.selected;
      assert.equal(values['{value:importPeriod.selected.value}'],'all');
      assert.match(preview.update.ids.importStatus.text,/已排除 2 笔充值或余额调整记录/);
      const submit = components.get('importConfirmButton').events[0].action.find((a: any)=>a.type==='script');
      const actualArgs = submit.args.map((arg: string)=>values[arg]??arg);
      const importEnv = { ...env, JTM_DB_USERNAME:'billing_importer' };
      const result=JSON.parse((await execute(uiCli,actualArgs,{env:importEnv,cwd:directory})).stdout);
      assert.match(result.update.ids.importStatus.text,/已导入 3 笔/);
      assert.match(result.update.ids.importStatus.text,/已排除 2 笔充值或余额调整记录/);
      assert.equal(result.update.ids.reportRows.data.src.find((r:any)=>r.uid==='bana')['cost.text'],'¥0.03');
      const summary=await queryBilling(readerUrl,{start:'2026-12-26',end:'2026-12-26'});
      assert.deepEqual(summary.channels.find(r=>r.channel==='bana'),{
        channel:'bana',records:'3',refundRecords:'1',consumedCny:'0.130000',refundedCny:'0.100000',netCny:'0.030000',credits:null,
      });
      assert.deepEqual(await importBillingCsv(writerUrl,'bana',file),{channel:'bana',records:3,inserted:0,skipped:3,excluded:2});
      assert.equal((await admin!.query("SELECT count(*) FROM bana_billing WHERE request_id='same-request'")).rows[0].count,'2');
      await admin!.query("INSERT INTO jt_billing (log_time,type,channel,cost) VALUES ('2026-12-26 12:00:00','消耗','#89 Bana',1)");
      const mapped=await run(['billing','summary','--start','2026-12-26','--end','2026-12-26','--channel-mappings','bana=89']);
      assert.equal(mapped.profitCny,'0.970000');
      // Source rows are fully validated before any write, including Excel data.
      await assert.rejects(importBillingCsv(writerUrl,'bana',fileURLToPath(new URL('./fixtures/bana-formula.xlsx',import.meta.url))));
      await assert.rejects(importBillingCsv(readerUrl,'bana',file));
      for(const id of Object.keys(result.update.ids))assert.ok(components.has(id),id);
    });
    await t.test('Bana refund-only days, timezone boundaries, concurrent imports, rollback and pre-migration reports', async () => {
      const file=join(directory,'bana.csv');
      const record=csvRecord('bana',{'时间':'2026-12-26T16:00:00.000001Z','请求日志 ID':'refund-only','变动金额':'0.100000'});
      await writeFile(file,csvText('bana',[record]));
      const concurrent=await Promise.all([importBillingCsv(writerUrl,'bana',file),importBillingCsv(writerUrl,'bana',file)]);
      assert.equal(concurrent.reduce((sum,r)=>sum+r.inserted,0),1);
      const summary=await queryBilling(readerUrl,{start:'2026-12-27',end:'2026-12-27'});
      assert.equal(summary.channels.find(r=>r.channel==='bana')!.netCny,'-0.100000');
      const stored=(await admin!.query("SELECT log_time::text FROM bana_billing WHERE request_id='refund-only'")).rows[0];
      assert.equal(stored.log_time,'2026-12-27 00:00:00.000001');
      await admin!.query("ALTER TABLE bana_billing ADD CONSTRAINT reject_bana_test CHECK (reason <> 'reject-import')");
      const rows=Array.from({length:251},(_,i)=>csvRecord('bana',{'请求日志 ID':`bana-rollback-${i}`,'原因':i===250?'reject-import':'normal'}));
      await writeFile(file,csvText('bana',rows));
      await assert.rejects(importBillingCsv(writerUrl,'bana',file));
      assert.equal((await admin!.query("SELECT count(*) FROM bana_billing WHERE request_id LIKE 'bana-rollback-%'")).rows[0].count,'0');
      await admin!.query('ALTER TABLE bana_billing DROP CONSTRAINT reject_bana_test');
      await admin!.query('ALTER TABLE bana_billing RENAME TO bana_billing_pending');
      try {
        const report=await queryBilling(readerUrl,{start:'2026-12-26',end:'2026-12-26'});
        assert.equal(report.channels.find(r=>r.channel==='bana')!.records,'0');
      } finally {await admin!.query('ALTER TABLE bana_billing_pending RENAME TO bana_billing');}
    });
    await t.test('empty UI results are explicit and database failures clear stale amounts without exposing connection details', async () => {
      const empty = await run(['billing', 'summary', '--start', '2027-01-01', '--end', '2027-01-01', '--output-format', 'ui']);
      assert.equal(empty.update.ids.totalAmount.text, '¥0.00');
      assert.match(empty.update.ids.status.text, /没有账单记录/);
      await admin!.query('DROP TABLE public.me_billing');
      await assert.rejects(execute(cli, [...args, '--output-format', 'ui'], { env, cwd: directory }), (error: unknown) => {
        const failure = error as Error & { code: number; stdout: string; stderr: string };
        assert.equal(failure.code, 1);
        const result = JSON.parse(failure.stdout);
        assert.equal(result.update.ids.totalAmount.text, '—');
        assert.equal(result.update.ids.reportRows.data.src.find((row: any) => row.uid === 'me')['cost.text'], '—');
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
