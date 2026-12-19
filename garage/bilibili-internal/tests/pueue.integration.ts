import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { room, seedFollowingSnapshot } from './fixtures.ts';
import { avatarId, avatarPath } from '../src/avatars.ts';

const execute = promisify(execFile);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');

test('standalone CLI with an isolated pueue daemon, then missing pueue and unavailable daemon', async t => {
  try { await execute('pueued', ['--version']); }
  catch { t.skip('pueued is not installed'); return; }
  const directory = await mkdtemp(join(tmpdir(), 'bi-queue-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const config = join(directory, 'pueue.yml');
  await writeFile(config, `shared:\n  pueue_directory: ${JSON.stringify(join(directory, 'daemon'))}\n  unix_socket_path: ${JSON.stringify(join(directory, 'socket'))}\n`);
  // No credentials are present in the daemon's initial environment either.
  const daemon = spawn('pueued', ['--config', config], {
    env: { PATH: process.env.PATH, HOME: directory, USER: process.env.USER }, stdio: 'ignore',
  });
  const closed = new Promise<void>(resolve => daemon.once('close', () => resolve()));
  t.after(async () => { daemon.kill('SIGTERM'); await closed; });
  let ready = false;
  for (let i = 0; i < 30 && daemon.exitCode === null; i++) {
    try { await execute('pueue', ['--config', config, 'group', '--json']); ready = true; break; }
    catch { await delay(100); }
  }
  assert.ok(ready, 'isolated daemon must start');
  let requests = 0;
  const headers: { cookie: string | undefined; userAgent: string | undefined }[] = [];
  const server = createServer(async (request, response) => {
    requests++;
    headers.push({ cookie: request.headers.cookie, userAgent: request.headers['user-agent'] });
    await delay(request.url?.startsWith('/2.') ? 1400 : 200);
    response.writeHead(200, { 'Content-Type': 'image/png' });
    response.end(png);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const cacheDir = join(directory, "cache with spaces and 'quotes'");
  const executable = join(directory, "cli with 'quotes'");
  await writeFile(executable, await readFile(new URL('../workflow/cli', import.meta.url)));
  await chmod(executable, 0o755);
  const cookie = 'test-cookie-not-for-pueue';
  const env: NodeJS.ProcessEnv = { ...process.env, PUEUE_CONFIG_PATH: config, BI_BILIBILI_COOKIES: cookie };
  const rooms = [room(1), room(2)].map(value => ({ ...value, face: `http://127.0.0.1:${address.port}/${value.uid}.png` }));
  const snapshot = async () => { env.BI_LIST_CACHE_KEY = await seedFollowingSnapshot(cacheDir, cookie, rooms); };
  await snapshot();
  const invoke = async (environment: NodeJS.ProcessEnv = env) => {
    const result = await execute(executable, ['following', 'live', '--output-format', 'alfred', '--cache-dir', cacheDir], {
      env: environment, cwd: '/', timeout: 30_000,
    });
    assert.equal(result.stderr, '');
    return JSON.parse(result.stdout);
  };
  const first = await invoke();
  assert.equal(first.rerun, 0.5);
  assert.equal(first.variables.BI_LIST_CACHE_KEY, env.BI_LIST_CACHE_KEY);
  let final = first;
  let sawPartial = false;
  for (let i = 0; i < 30; i++) {
    final = await invoke({ ...env, ...final.variables });
    const loaded = final.items.filter((item: { icon?: unknown }) => item.icon).length;
    if (loaded > 0 && loaded < rooms.length) sawPartial = true;
    if (!final.rerun) break;
    await delay(100);
  }
  assert.ok(final.items.every((item: { icon?: unknown }) => item.icon));
  assert.ok(sawPartial, 'one avatar must appear before the remaining download completes');
  assert.equal(final.rerun, undefined);
  assert.equal(requests, 2);
  const { stdout } = await execute('pueue', ['--config', config, 'status', '--json', '--group', 'bilibili-internal-avatars']);
  assert.ok(!stdout.includes(cookie), 'pueue must not persist the Cookie');
  const state = JSON.parse(stdout);
  assert.equal(Object.keys(state.tasks).length, 1, 'all avatars must share one pueue task across reruns');
  const task = Object.values(state.tasks)[0] as { command: string };
  assert.match(task.command, /download-batch/);

  rooms.forEach(value => { value.face += '?changed-url'; });
  await snapshot();
  const unchanged = await invoke();
  assert.ok(unchanged.items.every((item: { icon?: unknown }) => item.icon));
  assert.equal(requests, 2, 'same UID must keep its cached image even when its URL changes');

  // Simulate an Alfred PATH with Node.js available and pueue absent.
  const bin = join(directory, 'bin');
  await mkdir(bin);
  await symlink(process.execPath, join(bin, 'node'));
  rooms.forEach(value => { value.face += '?updated'; });
  await Promise.all(rooms.map(value => rm(avatarPath(cacheDir, avatarId(value)))));
  await snapshot();
  const synchronous = await invoke({ ...env, PATH: `${bin}:/usr/bin:/bin` });
  assert.ok(synchronous.items.every((item: { icon?: unknown }) => item.icon));
  assert.equal(synchronous.rerun, undefined);
  assert.equal(requests, 4);

  const unavailable = join(directory, 'unavailable.yml');
  await writeFile(unavailable, `shared:\n  pueue_directory: ${JSON.stringify(join(directory, 'unavailable'))}\n  unix_socket_path: ${JSON.stringify(join(directory, 'no-socket'))}\n`);
  rooms.forEach(value => { value.face += '-again'; });
  await Promise.all(rooms.map(value => rm(avatarPath(cacheDir, avatarId(value)))));
  await snapshot();
  const fallback = await invoke({ ...env, PUEUE_CONFIG_PATH: unavailable });
  assert.ok(fallback.items.every((item: { icon?: unknown }) => item.icon));
  assert.equal(fallback.rerun, undefined);
  assert.equal(requests, 6);
  assert.ok(headers.every(value => !value.cookie && value.userAgent === 'bilibili-internal/0.1.0 (Alfred Workflow; fradeet)'));
  t.diagnostic(`Real pueue tasks: 1; avatar requests: ${requests}; observed partial state: ${sawPartial}`);
});
