import test from 'node:test';
import assert from 'node:assert/strict';
import { dlsiteId } from '../src/services/work.ts';
import { run } from './helpers.ts';

test('DLsite numbers preserve six-digit IDs and pad newer IDs to eight digits', () => {
  for (const [input, expected] of [
    ['123456', '123456'], ['RJ123456', '123456'], ['1234567', '01234567'],
    ['RJ01234567', '01234567'], ['12345678', '12345678'], ['000123', '000123'],
    ['https://example.com/work/RJ1234567?from=browser#player', '01234567'],
    ['https://example.com/work/123456/', '123456'],
    ['https://example.com/kikoeru/work/1234567', '01234567'],
  ]) assert.equal(dlsiteId(input!), expected);
  for (const input of ['', '000000', '123456789', 'abc', 'file:///work/123456', 'https://example.com/work/123abc']) {
    assert.throws(() => dlsiteId(input));
  }
});

test('work command needs no API credentials, and errors never become URL arguments', async () => {
  const result = await run(['workflow/cli.mjs', 'work', 'dlsite-id', 'https://example.com/work/1234567']);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, '01234567\n');
  const invalid = await run(['workflow/cli.mjs', 'work', 'dlsite-id', 'invalid']);
  assert.equal(invalid.code, 1);
  assert.equal(invalid.stdout, '');
});
