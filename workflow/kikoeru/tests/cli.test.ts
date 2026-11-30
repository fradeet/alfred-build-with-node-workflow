import test from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.ts';

test('help exits successfully without Alfred error feedback', async () => {
  for (const args of [[], ['--help'], ['favourite', '--help'], ['work', '--help'], ['favourite', 'list', '--help'], ['work', 'dlsite-id', '--help']]) {
    const result = await run(['workflow/cli.mjs', ...args]);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Usage:/);
    assert.equal(result.stderr, '');
  }
});

test('parser failures preserve command output contracts', async () => {
  for (const args of [['favourite'], ['favourite', 'list', '--status'], ['work'], ['unknown'], ['1234567']]) {
    const result = await run(['workflow/cli.mjs', ...args]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /\[Kikoeru\]/);
    if (args[0] === 'favourite') assert.equal(JSON.parse(result.stdout).items[0].valid, false);
    else assert.equal(result.stdout, '');
  }
});

test('global debug works before the subcommand', async (t) => {
  const { environment } = await fixture(t);
  const result = await run(['workflow/cli.mjs', '--debug', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred'], environment);
  assert.equal(result.code, 0, result.stderr);
  assert.ok(JSON.parse(result.stdout).items.length);
  assert.match(result.stderr, /\[HTTP\]/);
});


test('Commander validates required options, choices and nested command arguments', async () => {
  for (const [args, message] of [
    [['favourite', 'list'], /required option.*--status/],
    [['favourite', 'list', '--status', 'marked'], /required option.*--output-format/],
    [['favourite', 'list', '--status', 'invalid'], /Allowed choices/],
    [['favourite', 'list', '--status', 'marked', '--output-format', 'alfred', '--order', 'invalid'], /Allowed choices/],
    [['favourite', 'list', '--status', 'marked', '--output-format', 'alfred', '--sort', 'invalid'], /Allowed choices/],
    [['favourite', 'list', '--status', 'marked', '--output-format', 'json'], /Allowed choices/],
    [['favourite', 'list', '--status', 'marked', '--output-format'], /argument missing/],
    [['work', 'dlsite-id'], /missing required argument/],
    [['work', 'dlsite-id', 'invalid'], /argument.*invalid/],
    [['work', 'dlsite-id', '123456', 'extra'], /too many arguments/],
  ] as const) {
    const result = await run(['workflow/cli.mjs', ...args]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, message);
  }
  const help = await run(['workflow/cli.mjs', 'favourite', 'list', '--help']);
  assert.match(help.stdout, /choices:.*marked/);
  assert.match(help.stdout, /default:\s+"updated_at"/);
  assert.match(help.stdout, /default:\s+"desc"/);
  assert.match(help.stdout, /--output-format <format>/);
  assert.match(help.stdout, /choices: "alfred"/);
});
