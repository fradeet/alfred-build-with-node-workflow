import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { atomicWrite, hash } from '../src/cache.ts';
import { dispatchAvatars, downloadAvatarBatch, planAvatarDisplay } from '../src/avatar-dispatch.ts';
import { avatarId, inspectAvatars } from '../src/avatars.ts';
import { room, seedFollowingSnapshot } from './fixtures.ts';

const exists = (path: string) => access(path).then(() => true, () => false);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');

test('one batch submission persists until execution, shares a three-request pool, and isolates image failures', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-single-batch-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = Array.from({ length: 8 }, (_, index) => ({ ...room(index + 1), face: `https://example.com/${index + 1}.png` }));
  const id = hash(rooms.map(avatarId).sort().join('\n'));
  const path = join(cacheDir, 'avatars', 'dispatch', `${id}.json`);
  await atomicWrite(path, JSON.stringify(rooms.map(({ uid, face }) => ({ uid, face }))));
  let submissions = 0;
  await dispatchAvatars(id, cacheDir, '/unused-cli', {
    available: async () => true,
    add: async batch => { assert.equal(batch, id); submissions++; return true; },
  });
  assert.equal(submissions, 1);
  assert.equal(await exists(path), true, 'queued tasks must retain their input until executed');
  const pending = await inspectAvatars(rooms, cacheDir);
  assert.equal(pending.pending, true);
  assert.equal(pending.unscheduled.length, 0, 'reruns must not enqueue queued batch members again');
  let running = 0, peak = 0, requests = 0;
  const result = await downloadAvatarBatch(id, cacheDir, async input => {
    requests++;
    peak = Math.max(peak, ++running);
    await delay(5);
    running--;
    return String(input).endsWith('/8.png') ? new Response('', { status: 503 }) : new Response(png);
  });
  assert.deepEqual(result, { downloaded: 7, total: 8 });
  assert.equal(peak, 3);
  assert.equal(requests, 9, 'one failed image retries once without aborting the batch');
  assert.equal(await exists(path), false);
  const final = await inspectAvatars(rooms, cacheDir);
  assert.equal(final.icons.size, 7);
  assert.equal(final.pending, false, 'failure cooldown must stop reruns');
});

test('failed batch submission downloads in the dispatcher process instead', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-batch-fallback-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const rooms = [room(1), room(2)];
  const id = hash(rooms.map(avatarId).sort().join('\n'));
  const path = join(cacheDir, 'avatars', 'dispatch', `${id}.json`);
  await atomicWrite(path, JSON.stringify(rooms));
  let submissions = 0;
  await dispatchAvatars(id, cacheDir, '/unused-cli', {
    available: async () => true, add: async () => { submissions++; return false; },
  }, async () => new Response(png));
  assert.equal(submissions, 1);
  assert.equal((await inspectAvatars(rooms, cacheDir)).icons.size, 2);
  assert.equal(await exists(path), false);
});

test('foreground planning does not submit tasks and concurrent reruns reuse the dispatcher', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-dispatch-plan-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  let probes = 0, submissions = 0;
  const queue = { available: async () => { probes++; return true; }, add: async () => { submissions++; return true; } };
  const first = await planAvatarDisplay([room(1)], cacheDir, '/unused-cli', queue);
  assert.equal(first.avatars.pending, true);
  assert.ok(first.afterOutput);
  const next = await planAvatarDisplay([room(1)], cacheDir, '/unused-cli', queue);
  assert.equal(next.avatars.pending, true);
  assert.equal(next.afterOutput, undefined);
  assert.equal(probes, 1);
  assert.equal(submissions, 0);
  const invalid = await planAvatarDisplay([{ ...room(2), face: '' }], cacheDir, '/unused-cli', queue);
  assert.equal(invalid.avatars.pending, false);
  assert.equal(invalid.afterOutput, undefined);
  assert.equal(probes, 1);
});

test('CLI returns and closes stdout before background task submission is allowed to finish', async t => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'bi-dispatch-order-'));
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const bin = join(cacheDir, 'bin');
  await mkdir(bin);
  await symlink(process.execPath, join(bin, 'node'));
  const gate = join(cacheDir, 'allow-submission');
  const submitted = join(cacheDir, 'submitted');
  const pueue = join(bin, 'pueue');
  // A queue submission cannot complete until the test has received the CLI's output.
  // This would deadlock/fail with foreground submission, without relying on latency thresholds.
  await writeFile(pueue, `#!/usr/bin/env node
import { access, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
if (process.argv[2] === 'add') {
  const deadline = Date.now() + 1500;
  let open = false;
  while (Date.now() < deadline) {
    open = await access(${JSON.stringify(gate)}).then(() => true, () => false);
    if (open) break;
    await delay(10);
  }
  if (!open) process.exit(2);
  await writeFile(${JSON.stringify(submitted)}, JSON.stringify({ hasCookie: Boolean(process.env.BI_BILIBILI_COOKIES) }));
  console.log('1');
}
`);
  await chmod(pueue, 0o755);
  const cookie = 'private-test-cookie';
  const cacheKey = await seedFollowingSnapshot(cacheDir, cookie, [room(1)]);
  const { stdout, stderr } = await promisify(execFile)(fileURLToPath(new URL('../workflow/cli', import.meta.url)), [
    'following', 'live', '--output-format', 'alfred', '--cache-dir', cacheDir,
  ], { env: { PATH: `${bin}:/usr/bin:/bin`, BI_BILIBILI_COOKIES: cookie, BI_LIST_CACHE_KEY: cacheKey }, timeout: 5000 });
  const result = JSON.parse(stdout);
  assert.equal(stderr, '');
  assert.equal(result.items[0].title, '主播');
  assert.equal(result.rerun, 0.5);
  assert.equal(result.items[0].icon, undefined);
  assert.equal(await exists(submitted), false);
  await writeFile(gate, 'ready');
  for (let i = 0; i < 100; i++) {
    if (await exists(submitted) && !await exists(join(cacheDir, 'avatars', 'dispatch.lock'))) break;
    await delay(50);
  }
  assert.equal(await exists(join(cacheDir, 'avatars', 'dispatch.lock')), false);
  assert.deepEqual(JSON.parse(await readFile(submitted, 'utf8')), { hasCookie: false });
});
