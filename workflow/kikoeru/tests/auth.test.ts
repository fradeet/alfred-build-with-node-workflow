import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { createClient } from '../src/api/client.ts';
import { createAuth } from '../src/services/auth.ts';
import { listReviews } from '../src/api/review.ts';
import { loadConfig } from '../src/config.ts';
import { fixture } from './helpers.ts';

test('login cache is private, validated and isolated by server/account', async (t) => {
  const { config, environment, state } = await fixture(t);
  const client = createClient(config);
  const list = (token: string) => listReviews(client, token, { status: 'marked', order: 'updated_at', sort: 'desc' });
  await createAuth(config, client).request(list);
  assert.deepEqual(state.loginBodies, [{ name: 'test-user', password: 'secret-password' }]);
  const path = join(config.cacheDir, 'auth.json');
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  assert.equal((await stat(config.cacheDir)).mode & 0o777, 0o700);
  assert.ok(!(await readFile(path, 'utf8')).includes('secret-password'));
  await createAuth(config, client).request(list);
  assert.equal(state.logins, 1);
  assert.equal(state.validations, 1);
  assert.notEqual(loadConfig({ ...environment, KIKOERU_USERNAME: 'other' }).cacheDir, config.cacheDir);
  assert.notEqual(loadConfig({ ...environment, KIKOERU_API_ENDPOINT: 'http://localhost:1234/api' }).cacheDir, config.cacheDir);
});

test('401 while validating a cached token triggers login', async (t) => {
  const { config, state } = await fixture(t);
  const client = createClient(config);
  await createAuth(config, client).request(async (token) => token);
  state.validationStatus = 401;
  assert.equal(await createAuth(config, client).request(async (token) => token), 'secret-token-2');
  assert.equal(state.logins, 2);
});

test('401 on a protected request retries once, then propagates failure', async (t) => {
  const { config, state } = await fixture(t);
  const client = createClient(config);
  state.rejectReviewOnce = true;
  await createAuth(config, client).request((token) => listReviews(client, token, { status: 'marked', order: 'updated_at', sort: 'desc' }));
  assert.equal(state.logins, 2);
  assert.equal(state.reviews, 2);
  state.reviewStatus = 401;
  state.rejectReviewOnce = false;
  await assert.rejects(createAuth(config, client).request((token) => listReviews(client, token, { status: 'marked', order: 'updated_at', sort: 'desc' })));
  assert.equal(state.logins, 3);
  assert.equal(state.reviews, 4);
});

test('expired or corrupt caches are replaced; non-auth errors do not trigger login', async (t) => {
  const { config, state } = await fixture(t);
  const client = createClient(config);
  const path = join(config.cacheDir, 'auth.json');
  await createAuth(config, client).request(async (token) => token);
  await writeFile(path, JSON.stringify({ token: 'expired', expiresAt: 0 }));
  await createAuth(config, client).request(async (token) => token);
  assert.equal(state.validations, 0);
  await writeFile(path, '{broken');
  await createAuth(config, client).request(async (token) => token);
  assert.equal(state.logins, 3);
  state.validationStatus = 403;
  await assert.rejects(createAuth(config, client).request(async (token) => token));
  assert.equal(state.logins, 3);
});

test('parallel unauthorized requests share a single re-login', async (t) => {
  const { config, state } = await fixture(t);
  const client = createClient(config);
  const auth = createAuth(config, client);
  state.rejectToken = await auth.request(async (token) => token);
  await Promise.all(Array.from({ length: 4 }, () => auth.request((token) => listReviews(client, token, { status: 'marked', order: 'updated_at', sort: 'desc' }))));
  assert.equal(state.logins, 2);
  assert.equal(state.reviews, 8);
});
