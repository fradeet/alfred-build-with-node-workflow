import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { runUICommand } from '../src/ui-runner.ts';
import { controlIds } from '../src/feedback.ts';

test('UI adapter returns error actions successfully while standalone CLI retains nonzero failure status', async () => {
  const execute = promisify(execFile);
  const ui = fileURLToPath(new URL('../workflow/jtokener-manager.alfredui/scripts/ui.mjs', import.meta.url));
  const cli = fileURLToPath(new URL('../workflow/jtokener-manager.alfredui/scripts/cli.mjs', import.meta.url));
  const args = ['billing', 'import', '--channel', 'jt', '--file', '/missing.csv', '--output-format', 'ui'];
  const env = { ...process.env, JTM_DB_ENDPOINT: '127.0.0.1:1', JTM_DB_USERNAME: 'test', JTM_DB_NAME: 'test' };
  const response = await execute(ui, args, { env });
  const result = JSON.parse(response.stdout);
  assert.match(result.update.ids.importStatus.text, /Unable to read the CSV/);
  for (const id of controlIds) assert.equal(result.update.ids[id].enabled, true);
  await assert.rejects(execute(cli, args, { env }), (error: unknown) => {
    assert.equal((error as { code: number }).code, 1);
    return true;
  });
});

test('missing output, runtime crashes and timeouts all restore UI controls', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-ui-runner-'));
  const script = join(directory, 'child.mjs');
  try {
    for (const source of ["process.exit(1)", "console.log('not JSON')", "throw new Error('private runtime detail')"]) {
      await writeFile(script, source);
      const response = JSON.parse(JSON.stringify(await runUICommand(script, ['billing', 'import'])));
      for (const id of controlIds) assert.equal(response.update.ids[id].enabled, true);
      assert.match(response.update.ids.importStatus.text, /could not finish/);
      assert.ok(!JSON.stringify(response).includes('private runtime detail'));
    }
    await writeFile(script, 'setInterval(() => {}, 1000)');
    const response = JSON.parse(JSON.stringify(await runUICommand(script, ['billing', 'summary'], 100)));
    assert.match(response.update.ids.status.text, /timed out/);
    assert.equal(response.update.ids.totalAmount.text, '—');
    for (const id of controlIds) assert.equal(response.update.ids[id].enabled, true);
    const mapping = JSON.parse(JSON.stringify(await runUICommand(script, ['billing', 'mapping', 'set'], 100)));
    assert.match(mapping.update.ids.mappingStatus.text, /timed out/);
    assert.equal(mapping.update.ids.profitAmount.text, '—');
    for (const id of controlIds) assert.equal(mapping.update.ids[id].enabled, true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
