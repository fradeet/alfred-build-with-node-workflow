import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fixture, run } from './helpers.ts';

test('bundled CLI supports all five statuses and reuses auth and cover caches', async (t) => {
  const { environment, state } = await fixture(t);
  for (const status of ['marked', 'listening', 'listened', 'replay', 'postponed']) {
    const result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', status, '--order', 'updated_at', '--sort', 'desc', '--output-format', 'alfred', '--debug'], environment);
    assert.equal(result.code, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.skipknowledge, true);
    assert.equal(output.cache.seconds, 60);
    assert.equal(output.items[0].arg, '1234567');
    assert.deepEqual(output.items[0].mods.alt.arg, ['work', 'dlsite-id', '1234567']);
    assert.equal(output.items[0].title, 'Test work');
    assert.equal(output.items[0].subtitle, 'Tag');
    assert.equal(output.items[0].quicklookurl, `${environment.KIKOERU_FRONTEND_URL}/work/1234567`);
    assert.deepEqual(await readFile(output.items[0].icon.path), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    assert.match(result.stderr, /\[HTTP\]/);
    assert.doesNotMatch(result.stderr + result.stdout, /secret-password|secret-token/);
  }
  assert.deepEqual(state.filters, ['marked', 'listening', 'listened', 'replay', 'postponed']);
  assert.ok(state.reviewQueries.every((query) => query.includes('order=updated_at') && query.includes('sort=desc') && !query.includes('page=') && !query.includes('output')));
  assert.equal(state.logins, 1);
  assert.equal(state.validations, 4);
  assert.equal(state.covers, 1);
});

test('cover errors do not discard valid results', async (t) => {
  const { environment, state } = await fixture(t);
  state.coverStatus = 404;
  const result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred'], environment);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).items[0].arg, '1234567');
  assert.equal(JSON.parse(result.stdout).items[0].icon, undefined);
  assert.match(result.stderr, /without a cover/);
});

test('explicit sorting options reach the API', async (t) => {
  const { environment, state } = await fixture(t);
  const result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred', '--order', 'id', '--sort', 'asc'], environment);
  assert.equal(result.code, 0, result.stderr);
  const query = new URLSearchParams(state.reviewQueries[0]);
  assert.equal(query.get('filter'), 'marked');
  assert.equal(query.get('order'), 'id');
  assert.equal(query.get('sort'), 'asc');
});

test('empty lists have a distinct, non-actionable result', async (t) => {
  const { environment, state } = await fixture(t);
  state.empty = true;
  const result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred'], environment);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).items[0].title, 'No works in this list');
  assert.equal(JSON.parse(result.stdout).items[0].valid, false);
  assert.equal(state.covers, 0);
});

test('API validation and login errors produce Alfred JSON without caching failures or exposing secrets', async (t) => {
  const { environment, state } = await fixture(t);
  state.malformed = true;
  let result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred'], environment);
  assert.equal(result.code, 1);
  assert.match(JSON.parse(result.stdout).items[0].subtitle, /unexpected response/);
  assert.equal(JSON.parse(result.stdout).cache, undefined);
  state.validationStatus = 401;
  state.loginStatus = 401;
  result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred'], environment);
  assert.equal(result.code, 1);
  assert.match(JSON.parse(result.stdout).items[0].subtitle, /Authentication failed/);
  assert.doesNotMatch(result.stdout + result.stderr, /secret-password|secret-token/);
});

test('invalid status, missing config and unknown options are reported before requests', async (t) => {
  const { environment, state } = await fixture(t);
  for (const args of [
    ['favourite', 'list', '--status', 'unknown'],
    ['favourite', 'list', '--unknown'],
    ['favourite', 'other'],
    ['favourite', 'list', '--status', 'marked', '--output-format', 'alfred', 'extra'],
    ['favourite', 'list', '--status', 'marked', '--output-format', 'alfred', '--order', 'unknown'],
    ['favourite', 'list', '--status', 'marked', '--output-format', 'alfred', '--sort', 'unknown'],
  ]) {
    const result = await run(['workflow/cli.mjs', ...args], environment);
    assert.equal(result.code, 1);
    assert.equal(JSON.parse(result.stdout).items[0].valid, false);
  }
  const result = await run(['workflow/cli.mjs', 'favourite', 'list', '--status', 'marked', '--output-format', 'alfred'], { ...environment, KIKOERU_PASSWORD: '' });
  assert.match(JSON.parse(result.stdout).items[0].subtitle, /KIKOERU_PASSWORD/);
  assert.equal(state.logins, 0);
});
