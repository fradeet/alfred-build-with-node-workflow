import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { atomicWrite } from '../src/cache.ts';
import { avatarId, avatarPath, cachedIcon, inspectAvatars, prepareAvatars, readAvatarJob, stageAvatarJobs } from '../src/avatars.ts';
import { advanceAvatarState, avatarResultFromState, initialAvatarState, parseAvatarState } from '../src/avatar-state.ts';
import { planAvatarDisplay } from '../src/avatar-dispatch.ts';
import { room, seedFollowingSnapshot } from './fixtures.ts';

const jobPath = (cacheDir: string, id: string) => join(cacheDir, 'avatars', 'jobs', `${id}.json`);
const job = (uid: number, state: string) => ({ uid, url: room(uid).face, state, updatedAt: Date.now() });

test('initialization matches UID, ignores URL changes and does not inspect image content', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-state-init-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = [room(1), room(2), room(3), { ...room(4), face: '' }];
  await atomicWrite(avatarPath(cacheDir, '1'), 'x');
  await atomicWrite(jobPath(cacheDir, '2'), JSON.stringify(job(2, 'failed')));
  const result = await inspectAvatars(rooms, cacheDir);
  const state = initialAvatarState(rooms, randomUUID(), result, result.failed);
  assert.deepEqual(state.pending, ['3']);
  assert.deepEqual(state.failed, ['2', '4']);
  const changed = { ...room(1), face: 'https://example.com/changed.png' };
  assert.equal(avatarId(changed), '1');
  const cached = await prepareAvatars([changed], cacheDir, async () => assert.fail('URL changes must reuse the same UID cache'));
  assert.ok(cached.icons.has('1'));
  const fresh = await prepareAvatars([room(5)], cacheDir, async () => new Response('x'));
  assert.ok(fresh.icons.has('5'), 'nonempty bodies are accepted without format sniffing');
  const empty = await prepareAvatars([room(6)], cacheDir, async () => new Response(''));
  assert.equal(empty.icons.size, 0);
});

test('only pending records are read; complete transitions check metadata once and failures stop polling', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-state-progress-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = Array.from({ length: 8 }, (_, index) => room(index + 1));
  for (const [uid, state] of [[1, 'complete'], [2, 'complete'], [3, 'failed'], [5, 'queued']] as const) {
    await atomicWrite(jobPath(cacheDir, String(uid)), JSON.stringify(job(uid, state)));
  }
  await atomicWrite(jobPath(cacheDir, '7'), '{broken');
  await atomicWrite(jobPath(cacheDir, '8'), JSON.stringify(job(99, 'complete')));
  await atomicWrite(avatarPath(cacheDir, '2'), 'ready');
  const records: string[] = [], icons: string[] = [];
  const readers = {
    job: async (directory: string, id: string) => { records.push(id); return readAvatarJob(directory, id); },
    icon: async (directory: string, id: string) => { icons.push(id); return cachedIcon(directory, id); },
  };
  const state = { listCacheKey: randomUUID(), pending: ['1', '2', '3', '5', '6', '7', '8'], failed: ['4'] };
  const next = await advanceAvatarState(state, cacheDir, readers);
  assert.deepEqual(next.pending, ['1', '5', '6', '7', '8']);
  assert.deepEqual(next.failed, ['4', '3']);
  assert.deepEqual(records, state.pending);
  assert.deepEqual(icons, ['1', '2']);
  await rm(avatarPath(cacheDir, '2'));
  records.length = 0;
  icons.length = 0;
  const subsequent = await advanceAvatarState(next, cacheDir, readers);
  assert.deepEqual(records, next.pending);
  assert.deepEqual(icons, ['1']);
  assert.ok(avatarResultFromState(rooms, cacheDir, subsequent).icons.has('2'), 'completed avatars are trusted for the round');
});

test('invalid variables rebuild only avatar state and never probe or resubmit during a continuation', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-state-invalid-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = [room(1), room(2)];
  const key = randomUUID();
  const valid = { listCacheKey: key, pending: ['2'], failed: [] };
  assert.deepEqual(parseAvatarState(JSON.stringify(valid), key, rooms), valid);
  const invalid = [
    '{broken', JSON.stringify({ ...valid, listCacheKey: randomUUID() }),
    JSON.stringify({ ...valid, pending: ['3'] }), JSON.stringify({ ...valid, pending: ['2', '2'] }),
    JSON.stringify({ ...valid, failed: ['2'] }), JSON.stringify({ ...valid, pending: ['2-hash'] }),
  ];
  await atomicWrite(avatarPath(cacheDir, '1'), 'cached');
  let probes = 0, submissions = 0;
  const queue = { available: async () => { probes++; return true; }, add: async () => { submissions++; return true; } };
  for (const serializedState of invalid) {
    assert.equal(parseAvatarState(serializedState, key, rooms), undefined);
    const plan = await planAvatarDisplay(rooms, cacheDir, '/unused', queue, { cacheKey: key, serializedState, continuing: true });
    assert.deepEqual(plan.avatarState, valid);
    assert.equal(plan.afterOutput, undefined);
  }
  assert.equal(probes, 0);
  assert.equal(submissions, 0);
});

test('built CLI carries shrinking pending state, trusts completed files and preserves the poll deadline on rebuild', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-state-cli-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = [room(1), room(2)];
  const cookie = 'test-cookie';
  const key = await seedFollowingSnapshot(cacheDir, cookie, rooms);
  await atomicWrite(avatarPath(cacheDir, '1'), 'cached');
  await stageAvatarJobs([room(2)], cacheDir);
  const execute = promisify(execFile);
  const invoke = async (variables: NodeJS.ProcessEnv) => JSON.parse((await execute(fileURLToPath(new URL('../workflow/cli', import.meta.url)), [
    'following', 'live', '--output-format', 'alfred', '--cache-dir', cacheDir,
  ], { env: { PATH: process.env.PATH, BI_BILIBILI_COOKIES: cookie, ...variables }, timeout: 3000 })).stdout);
  const initial = await invoke({ BI_LIST_CACHE_KEY: key });
  assert.deepEqual(JSON.parse(initial.variables.BI_AVATAR_STATE), { listCacheKey: key, pending: ['2'], failed: [] });
  await atomicWrite(jobPath(cacheDir, '2'), JSON.stringify(job(2, 'complete')));
  const staleComplete = await invoke(initial.variables);
  assert.deepEqual(JSON.parse(staleComplete.variables.BI_AVATAR_STATE).pending, ['2']);
  await atomicWrite(avatarPath(cacheDir, '2'), 'downloaded');
  const finished = await invoke(staleComplete.variables);
  assert.deepEqual(JSON.parse(finished.variables.BI_AVATAR_STATE).pending, []);
  assert.equal(finished.rerun, undefined);
  await rm(join(cacheDir, 'avatars', 'images'), { recursive: true });
  await rm(join(cacheDir, 'avatars', 'jobs'), { recursive: true });
  const reused = await invoke(finished.variables);
  assert.ok(reused.items.every((item: { icon?: unknown }) => item.icon));
  const oldTimer = String(Date.now() - 31_000);
  const rebuilt = await invoke({ ...finished.variables, BI_AVATAR_STATE: '{broken', BI_AVATAR_POLL_STARTED_AT: oldTimer });
  assert.deepEqual(JSON.parse(rebuilt.variables.BI_AVATAR_STATE).pending, ['1', '2']);
  assert.equal(rebuilt.rerun, undefined);
  assert.equal(rebuilt.variables.BI_AVATAR_POLL_STARTED_AT, oldTimer);
});
