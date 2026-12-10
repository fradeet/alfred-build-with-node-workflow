import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { avatarId, avatarPath, downloadAvatar, prepareAvatars } from '../src/avatars.ts';
import { atomicWrite, cachedLiveFollowing, hash } from '../src/cache.ts';
import { liveFollowingFeedback } from '../src/alfred.ts';
import type { AvatarQueue } from '../src/pueue.ts';
import { response, room } from './fixtures.ts';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
const unavailable: AvatarQueue = { available: async () => false, add: async () => assert.fail('Queue is unavailable') };

test('synchronous fallback limits concurrency, downloads before returning and reuses valid images', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-avatars-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let running = 0, peak = 0, requests = 0;
  const request: typeof fetch = async (_input, init) => {
    requests++;
    peak = Math.max(peak, ++running);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('Cookie'), null);
    assert.equal(headers.get('User-Agent'), 'bilibili-internal/0.1.0 (Alfred Workflow; fradeet)');
    await delay(5);
    running--;
    return new Response(png);
  };
  const rooms = Array.from({ length: 8 }, (_, i) => room(i + 1));
  const result = await prepareAvatars(rooms, cacheDir, unavailable, request);
  assert.equal(requests, 8);
  assert.equal(peak, 3);
  assert.equal(result.pending, false);
  assert.equal(result.icons.size, 8);
  assert.deepEqual(await readFile(result.icons.get(avatarId(rooms[0]!))!), png);
  const warm = await prepareAvatars(rooms, cacheDir, {
    available: async () => assert.fail('Warm cache must not probe pueue'), add: unavailable.add,
  }, request);
  assert.equal(warm.icons.size, 8);
  assert.equal(requests, 8);

  // Exercise the bundled artifact from a standalone directory and minimal PATH.
  const executable = join(cacheDir, 'standalone', 'cli');
  await atomicWrite(executable, await readFile(new URL('../workflow/cli', import.meta.url)));
  const { chmod } = await import('node:fs/promises');
  await chmod(executable, 0o755);
  const cookie = 'test-only-cookie';
  await atomicWrite(join(cacheDir, 'following', hash(cookie), 'snapshot.json'), JSON.stringify({ createdAt: Date.now(), rooms }));
  const { stdout } = await promisify(execFile)(executable, ['following', 'live', '--output-format', 'alfred', '--cache-dir', cacheDir], {
    cwd: '/', env: { PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, BI_BILIBILI_COOKIES: cookie },
  });
  const output = JSON.parse(stdout);
  assert.equal(output.items.length, 8);
  assert.equal(output.items[0].icon.path, result.icons.get(avatarId(rooms[0]!)));
  assert.equal(output.rerun, undefined);
  assert.deepEqual(output.cache, { seconds: 60 });
  assert.equal(output.items[0].arg, 'https://live.bilibili.com/1');
});

test('background downloads progressively appear, reruns reuse jobs, and polling has a deadline', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-progress-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const jobs: string[] = [];
  const queue: AvatarQueue = { available: async () => true, add: async id => { jobs.push(id); await delay(5); return true; } };
  const rooms = [room(1), room(2)];
  const [first] = await Promise.all([
    prepareAvatars(rooms, cacheDir, queue), prepareAvatars(rooms, cacheDir, queue),
  ]);
  assert.equal(jobs.length, 2);
  assert.equal(first!.icons.size, 0);
  const initial = liveFollowingFeedback(rooms, first!);
  assert.equal(initial.rerun, 0.5);
  assert.deepEqual(initial.cache, { seconds: 0 });
  assert.equal(initial.items[0]!.icon, undefined);
  const request: typeof fetch = async () => new Response(png);
  assert.equal(await downloadAvatar(jobs[0]!, cacheDir, request), true);
  const partial = await prepareAvatars(rooms, cacheDir, queue);
  const next = liveFollowingFeedback(rooms, partial, initial.variables!.BI_AVATAR_POLL_STARTED_AT);
  assert.equal(next.rerun, 0.5);
  assert.deepEqual(next.cache, { seconds: 0 });
  assert.equal(partial.icons.size, 1);
  assert.equal(jobs.length, 2);
  assert.deepEqual(next.items.map(item => item.uid), initial.items.map(item => item.uid));
  assert.equal(liveFollowingFeedback(rooms, partial, String(Date.now() - 31_000)).rerun, undefined);
  assert.equal(await downloadAvatar(jobs[1]!, cacheDir, request), true);
  const complete = liveFollowingFeedback(rooms, await prepareAvatars(rooms, cacheDir, queue));
  assert.equal(complete.rerun, undefined);
  assert.deepEqual(complete.cache, { seconds: 60 });
  assert.ok(complete.items.every(item => item.icon?.path));
  const manifest = await readFile(join(cacheDir, 'avatars', 'jobs', `${jobs[0]}.json`), 'utf8');
  assert.ok(!manifest.includes('Cookie'));
});

test('download errors are bounded and cooled down; failed enqueue falls back synchronously', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-failure-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let requests = 0;
  const invalid: typeof fetch = async () => { requests++; return new Response('<html>Not an image</html>'); };
  const queue: AvatarQueue = { available: async () => true, add: async () => false };
  const failed = await prepareAvatars([room(1)], cacheDir, queue, invalid);
  assert.equal(requests, 2);
  assert.equal(failed.icons.size, 0);
  assert.equal(failed.pending, false);
  assert.deepEqual(liveFollowingFeedback([room(1)], failed).cache, { seconds: 0 });
  await prepareAvatars([room(1)], cacheDir, unavailable, invalid);
  assert.equal(requests, 2);
  const changed = { ...room(1), face: 'https://example.com/new.png' };
  const updated = await prepareAvatars([changed], cacheDir, queue, async () => new Response(png));
  assert.ok(updated.icons.has(avatarId(changed)));
  assert.equal(updated.pending, false);
  const oversized = await prepareAvatars([room(2)], cacheDir, unavailable, async () => new Response(png, {
    headers: { 'Content-Length': String(3 * 1024 * 1024) },
  }));
  assert.equal(oversized.icons.size, 0);
  assert.equal(oversized.pending, false);
  let enqueued = 0;
  const interrupted = await prepareAvatars([room(4), room(5)], cacheDir, {
    available: async () => true,
    add: async () => ++enqueued === 1,
  }, async () => new Response(png));
  assert.equal(interrupted.icons.size, 2);
  assert.equal(interrupted.pending, false);
});

test('workers deduplicate downloads and recover corrupt or expired job records', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-recovery-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = [room(1)];
  const id = avatarId(rooms[0]!);
  const path = join(cacheDir, 'avatars', 'jobs', `${id}.json`);
  const jobs: string[] = [];
  const queue: AvatarQueue = { available: async () => true, add: async id => { jobs.push(id); return true; } };
  await atomicWrite(path, '{broken');
  await prepareAvatars(rooms, cacheDir, queue);
  assert.equal(jobs.length, 1);
  const record = JSON.parse(await readFile(path, 'utf8'));
  await atomicWrite(path, JSON.stringify({ ...record, updatedAt: Date.now() - 130_000 }));
  await prepareAvatars(rooms, cacheDir, queue);
  assert.equal(jobs.length, 2);
  let requests = 0;
  const request: typeof fetch = async () => { requests++; await delay(10); return new Response(png); };
  assert.deepEqual(await Promise.all([downloadAvatar(id, cacheDir, request), downloadAvatar(id, cacheDir, request)]), [true, true]);
  assert.equal(requests, 1);
  await atomicWrite(avatarPath(cacheDir, id), '<html>corrupt cached file</html>');
  await prepareAvatars(rooms, cacheDir, unavailable, request);
  assert.equal(requests, 2);
  assert.equal(await downloadAvatar('../invalid', cacheDir, request), false);
});

test('list snapshots are credential-scoped, short-lived and recover from corruption', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-snapshot-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let requests = 0;
  const request: typeof fetch = async () => { requests++; return response([room(requests)]); };
  await cachedLiveFollowing('account-a', cacheDir, request);
  await cachedLiveFollowing('account-a', cacheDir, request);
  assert.equal(requests, 1);
  await cachedLiveFollowing('account-b', cacheDir, request);
  assert.equal(requests, 2);
  const path = join(cacheDir, 'following', hash('account-a'), 'snapshot.json');
  const saved = await readFile(path, 'utf8');
  assert.ok(!saved.includes('account-a'));
  await atomicWrite(path, JSON.stringify({ ...JSON.parse(saved), createdAt: Date.now() - 61_000 }));
  await cachedLiveFollowing('account-a', cacheDir, request);
  assert.equal(requests, 3);
  await atomicWrite(path, '{broken');
  await cachedLiveFollowing('account-a', cacheDir, request);
  assert.equal(requests, 4);
});
