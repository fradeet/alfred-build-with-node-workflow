import test from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.ts';

test('help exits successfully without Alfred error feedback', async () => {
  for (const args of [[], ['--help'], ['favourite', '--help'], ['work', '--help']]) {
    const result = await run(['workflow/cli.mjs', ...args]);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Usage:/);
    assert.equal(result.stderr, '');
  }
});

test('parser failures preserve command output contracts', async () => {
  for (const args of [['favourite'], ['favourite', 'list', '--status'], ['work'], ['unknown']]) {
    const result = await run(['workflow/cli.mjs', ...args]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /\[Kikoeru\]/);
    if (args[0] === 'favourite') assert.equal(JSON.parse(result.stdout).items[0].valid, false);
    else assert.equal(result.stdout, '');
  }
});

test('global debug works before the subcommand', async (t) => {
  const { environment } = await fixture(t);
  const result = await run(['workflow/cli.mjs', '--debug', 'favourite', 'list', '--status', 'marked'], environment);
  assert.equal(result.code, 0, result.stderr);
  assert.ok(JSON.parse(result.stdout).items.length);
  assert.match(result.stderr, /\[HTTP\]/);
});
