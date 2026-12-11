import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { atomicWrite, cachedLiveFollowing, followingSnapshotPath } from '../src/cache.ts';
import { defaultPagination } from '../src/following.ts';
import { liveFollowingFeedback } from '../src/alfred.ts';
import { stageAvatarJobs } from '../src/avatars.ts';
import { body, page, response, room } from './fixtures.ts';

test('no key starts a fresh load; a matching key reuses its snapshot beyond 60 seconds', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-keyed-snapshots-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let requests = 0;
  const request: typeof fetch = async () => response([room(++requests)]);
  const first = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, undefined, request);
  const second = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, undefined, request);
  assert.equal(requests, 2);
  assert.notEqual(first.cacheKey, second.cacheKey);
  assert.equal(first.rooms[0]!.roomid, 1);
  assert.equal(second.rooms[0]!.roomid, 2);
  const path = followingSnapshotPath(cacheDir, 'account-a', first.cacheKey!);
  const saved = await readFile(path, 'utf8');
  assert.ok(!saved.includes('account-a'));
  await atomicWrite(path, JSON.stringify({ ...JSON.parse(saved), createdAt: Date.now() - 61_000 }));
  const reused = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, first.cacheKey, request);
  assert.equal(reused.cacheKey, first.cacheKey);
  assert.deepEqual(reused.rooms, first.rooms);
  assert.equal(requests, 2);
});

test('keys are scoped to account and pagination; invalid, missing and corrupt keys get replaced', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-key-scope-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let requests = 0;
  const request: typeof fetch = async () => response([room(++requests)]);
  const first = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, undefined, request);
  for (const [cookie, pagination] of [
    ['account-b', defaultPagination],
    ['account-a', { page: 2, pageSize: 9 }],
    ['account-a', { page: 1, pageSize: 20 }],
  ] as const) {
    const next = await cachedLiveFollowing(cookie, cacheDir, pagination, first.cacheKey, request);
    assert.notEqual(next.cacheKey, first.cacheKey);
    assert.notEqual(next.rooms[0]!.roomid, 1);
  }
  assert.equal(requests, 4);
  for (const key of ['../outside', '', 'not-a-key', randomUUID()]) {
    const next = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, key, request);
    assert.ok(next.cacheKey);
    assert.notEqual(next.cacheKey, key);
  }
  const path = followingSnapshotPath(cacheDir, 'account-a', first.cacheKey!);
  await atomicWrite(path, '{broken');
  const repaired = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, first.cacheKey, request);
  assert.notEqual(repaired.cacheKey, first.cacheKey);
  await rm(followingSnapshotPath(cacheDir, 'account-a', repaired.cacheKey!));
  const replaced = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, repaired.cacheKey, request);
  assert.notEqual(replaced.cacheKey, repaired.cacheKey);
  assert.equal(requests, 10);
});

test('cleanup is independent of reuse and a write failure returns the list without enabling rerun', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-snapshot-cleanup-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let requests = 0;
  const request: typeof fetch = async () => response([room(++requests)]);
  const first = await cachedLiveFollowing('account-a', cacheDir, defaultPagination, undefined, request);
  const path = followingSnapshotPath(cacheDir, 'account-a', first.cacheKey!);
  const oldTime = new Date(Date.now() - 2 * 86_400_000);
  await utimes(path, oldTime, oldTime);
  await utimes(join(dirname(path), '.cleanup'), oldTime, oldTime);
  await cachedLiveFollowing('account-a', cacheDir, defaultPagination, first.cacheKey, request);
  assert.equal(requests, 1, 'reading with a key does not expire the snapshot by age');
  await cachedLiveFollowing('account-a', cacheDir, defaultPagination, undefined, request);
  await assert.rejects(readFile(path), { code: 'ENOENT' });
  const blocked = join(cacheDir, 'not-a-directory');
  await writeFile(blocked, 'occupied');
  const snapshot = await cachedLiveFollowing('account-a', blocked, defaultPagination, undefined, request);
  assert.equal(snapshot.rooms.length, 1);
  assert.equal(snapshot.cacheKey, undefined);
  const feedback = liveFollowingFeedback(snapshot.rooms, { icons: new Map(), pending: true }, undefined, snapshot.cacheKey);
  assert.equal(feedback.rerun, undefined);
  assert.equal(feedback.variables!.BI_LIST_CACHE_KEY, '');
  assert.equal(feedback.variables!.BI_AVATAR_POLL_STARTED_AT, '');
});

test('built CLI passes the key through output variables, resets invalid sessions, and keeps JSON mode live', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-cli-cache-key-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const counter = join(cacheDir, 'requests');
  const preload = join(cacheDir, 'mock-api.mjs');
  const rooms = [room(1)];
  await stageAvatarJobs(rooms, cacheDir); // Keep avatar work pending without launching external tasks.
  await writeFile(preload, `import { appendFile } from 'node:fs/promises';
globalThis.fetch = async input => {
  const url = new URL(String(input));
  if (url.searchParams.get('page') !== '2' || url.searchParams.get('page_size') !== '20') throw new Error('Incorrect pagination');
  await appendFile(${JSON.stringify(counter)}, 'request\\n');
  return Response.json(process.env.BI_TEST_API_FAIL ? { code: -101 } : ${JSON.stringify(body({ ...page(rooms), pageSize: 20 }))});
};`);
  const execute = promisify(execFile);
  const invoke = async (variables: NodeJS.ProcessEnv = {}, format = 'alfred') => execute(process.execPath, [
    '--import', preload, fileURLToPath(new URL('../workflow/cli', import.meta.url)),
    'following', 'live', '--page', '2', '--page-size', '20', '--output-format', format, '--cache-dir', cacheDir,
  ], { env: { PATH: process.env.PATH, BI_BILIBILI_COOKIES: 'test-cookie', ...variables } });
  const count = async () => (await readFile(counter, 'utf8')).split('request').length - 1;
  const first = JSON.parse((await invoke()).stdout);
  assert.ok(first.variables.BI_LIST_CACHE_KEY);
  assert.equal(first.rerun, 0.5);
  const second = JSON.parse((await invoke(first.variables)).stdout);
  assert.equal(second.variables.BI_LIST_CACHE_KEY, first.variables.BI_LIST_CACHE_KEY);
  assert.equal(await count(), 1);
  const fresh = JSON.parse((await invoke()).stdout);
  assert.notEqual(fresh.variables.BI_LIST_CACHE_KEY, first.variables.BI_LIST_CACHE_KEY);
  assert.equal(await count(), 2);
  const oldTimer = String(Date.now() - 31_000);
  const expiredPoll = JSON.parse((await invoke({ ...first.variables, BI_AVATAR_POLL_STARTED_AT: oldTimer })).stdout);
  assert.equal(expiredPoll.rerun, undefined);
  const invalid = JSON.parse((await invoke({ BI_LIST_CACHE_KEY: '../invalid', BI_AVATAR_POLL_STARTED_AT: oldTimer })).stdout);
  assert.equal(invalid.rerun, 0.5, 'a newly fetched snapshot starts a fresh poll window');
  assert.notEqual(invalid.variables.BI_LIST_CACHE_KEY, first.variables.BI_LIST_CACHE_KEY);
  assert.equal(await count(), 3);
  assert.deepEqual(JSON.parse((await invoke(first.variables, 'json')).stdout), rooms);
  assert.equal(await count(), 4);
  try {
    await invoke({ BI_LIST_CACHE_KEY: '../invalid', BI_AVATAR_POLL_STARTED_AT: oldTimer, BI_TEST_API_FAIL: '1' });
    assert.fail('API error should fail the CLI');
  } catch (error) {
    const failure = error as { stdout: string; code: number };
    assert.equal(failure.code, 1);
    const output = JSON.parse(failure.stdout);
    assert.deepEqual(output.variables, { BI_LIST_CACHE_KEY: '', BI_AVATAR_STATE: '', BI_AVATAR_POLL_STARTED_AT: '' });
    assert.equal(output.rerun, undefined);
    assert.deepEqual(output.cache, { seconds: 0 });
  }
});
