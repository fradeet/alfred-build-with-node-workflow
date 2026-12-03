import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const cli = join(root, 'workflow/cli.mjs');
const task = {
  id: 439, created_at: 1796305697, updated_at: 1796305700,
  task_id: 'task_queue', platform: 'zy', action: '', status: 'QUEUED', progress: '20%',
  user_id: 8, username: 'tester', channel_id: 12, group: 'default', quota: 0,
  submit_time: 1796305697, start_time: 0, finish_time: 0, fail_reason: '',
  properties: null, data: null, admin_info: { task_plugin: { name: 'Sample Plugin', key: 'sample-plugin' } }, future_field: 'retained',
};

async function run(args: string[], environment: NodeJS.ProcessEnv = {}, cwd = root, executable = cli) {
  const env = { ...process.env };
  for (const name of ['BASE_URL', 'MANAGE_TOKEN', 'USER_ID', 'alfred_debug']) delete env[name];
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(executable, args, { cwd, env: { ...env, ...environment } });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (data: string) => { stdout += data; });
    child.stderr.setEncoding('utf8').on('data', (data: string) => { stderr += data; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

async function fixture(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'new-api-manager-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const state = { mode: 'ok', artifactMode: 'ok', requests: [] as { url: URL; authorization?: string; userId?: string }[] };
  const server = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost');
    state.requests.push({
      url,
      ...(request.headers.authorization ? { authorization: request.headers.authorization } : {}),
      ...(request.headers['new-api-user'] ? { userId: String(request.headers['new-api-user']) } : {}),
    });
    response.setHeader('content-type', 'application/json');
    const artifactPath = url.pathname.match(/\/api\/task\/(.+)\/artifacts$/);
    if (artifactPath) {
      const taskId = decodeURIComponent(artifactPath[1]!);
      if (['401', '403', '404'].includes(state.artifactMode)) {
        response.statusCode = Number(state.artifactMode);
        response.end(JSON.stringify({ success: false, code: 'ACCESS_TOKEN_SCOPE_DENIED', message: 'fake-admin-token' }));
        return;
      }
      if (state.artifactMode === 'business') {
        response.end(JSON.stringify({ success: false, code: 'ACCESS_TOKEN_SCOPE_DENIED', message: 'fake-admin-token' }));
        return;
      }
      const contentURL = `http://${request.headers.host}/v1/tasks/${encodeURIComponent(taskId)}/artifacts/video/content?signature=fake-signed-link&expires=123`;
      response.end(JSON.stringify({
        success: true, message: '', data: {
          task_id: state.artifactMode === 'mismatch' ? 'wrong-task' : taskId,
          artifacts: ['empty', 'legacy'].includes(state.artifactMode) ? [] : [{
            key: 'video', type: 'video', mime_type: 'video/mp4',
            content_url: state.artifactMode === 'unsafe' ? 'javascript:alert(1)' : contentURL,
          }],
          ...(state.artifactMode === 'legacy' ? {
            legacy_content_url: contentURL,
            legacy_audio_clips: [{ audio_url: `http://${request.headers.host}/clip.mp3`, title: 'Legacy song' }],
          } : {}),
        },
      }));
      return;
    }
    if (state.mode === '401' || state.mode === '403' || state.mode === '503'
      || (state.mode === 'retry' && state.requests.length === 1)) {
      response.statusCode = state.mode === '401' ? 401 : state.mode === '403' ? 403 : 503;
      response.end(JSON.stringify({ success: false, message: 'fake-admin-token upstream-secret' }));
      return;
    }
    if (state.mode === 'invalid-json') { response.end('<html>fake-admin-token</html>'); return; }
    if (state.mode === 'business') {
      response.end(JSON.stringify({ success: false, message: 'fake-admin-token upstream-secret' }));
      return;
    }
    let items: unknown = [
      { ...task, properties: { origin_model_name: 'requested-model', upstream_model_name: 'upstream-model' } },
      { ...task, id: 438, task_id: 'task_failed', status: 'FAILURE', progress: '100%', finish_time: task.submit_time + 42, fail_reason: '上游失败\n完整原因', properties: { upstream_model_name: 'upstream-model' } },
    ];
    if (state.mode === 'empty') items = [];
    if (state.mode === 'malformed') items = [{ ...task, progress: null }];
    if (state.mode === 'unknown-status') items = [{ ...task, status: 'VENDOR_PENDING', admin_info: null }];
    if (state.mode === 'missing-id') items = [{ ...task, task_id: '' }];
    response.end(JSON.stringify({
      success: true, message: '', data: {
        page: Number(url.searchParams.get('p')),
        page_size: Number(url.searchParams.get('page_size')),
        total: state.mode === 'empty' ? 0 : 439, items,
      },
    }));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test server address');
  const environment = { BASE_URL: `http://127.0.0.1:${address.port}`, MANAGE_TOKEN: 'fake-admin-token' };
  return { state, environment, directory };
}

function feedback(result: Awaited<ReturnType<typeof run>>) {
  const parsed = JSON.parse(result.stdout);
  assert(Array.isArray(parsed.items));
  assert.equal(result.stdout.trim().split('\n').length, 1);
  assert.equal(parsed.cache.seconds, 0);
  return parsed;
}

test('all help levels work without configuration; parser errors honor output contracts', async () => {
  for (const args of [[], ['--help'], ['task', '--help'], ['task', 'list', '--help'], ['task', 'artifacts', '--help']]) {
    const result = await run(args);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Usage:/);
    assert.equal(result.stderr, '');
  }
  for (const args of [
    ['task'], ['unknown'], ['task', 'unknown'], ['task', 'list', 'extra'],
    ['task', 'list', '--page', '0'], ['task', 'list', '--page-size', '101'],
    ['task', 'list', '--page', '1.5'], ['task', 'list', '--channel-id', '-1'],
    ['task', 'list', '--status'], ['task', 'list', '--output-format', 'csv'],
    ['task', 'list', '--unknown'],
    ['task', 'artifacts'], ['task', 'artifacts', ''], ['task', 'artifacts', 'id', 'extra'],
  ]) {
    const result = await run(args);
    assert.equal(result.code, 1, args.join(' '));
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /\[New API\]/);
  }
  for (const option of [['--output-format', 'alfred'], ['--output-format=alfred']]) {
    const result = await run(['task', 'list', '--page-size', '101', ...option]);
    assert.equal(result.code, 1);
    assert.equal(feedback(result).items[0].valid, false);
  }
});

test('explicit env file, bearer normalization, optional user header and all filters reach the API', async (t) => {
  const { state, environment, directory } = await fixture(t);
  const envPath = join(directory, '.env');
  await writeFile(envPath, `BASE_URL=${environment.BASE_URL}/prefix/\nMANAGE_TOKEN="Bearer fake-admin-token"\nUSER_ID=7\n`, { mode: 0o600 });
  const result = await run([
    '--env-file', envPath, 'task', 'list', '--page', '2', '--page-size', '10',
    '--task-id', 'task_带 空格', '--status', 'QUEUED', '--platform', 'zy', '--action', 'GENERATE',
    '--channel-id', '12', '--start-timestamp', '100', '--end-timestamp', '200',
  ]);
  assert.equal(result.code, 0, result.stderr);
  const request = state.requests[0]!;
  assert.equal(request.authorization, 'Bearer fake-admin-token');
  assert.equal(request.userId, '7');
  assert.equal(request.url.pathname, '/prefix/api/task');
  assert.deepEqual(Object.fromEntries(request.url.searchParams), {
    p: '2', page_size: '10', task_id: 'task_带 空格', status: 'QUEUED', platform: 'zy',
    action: 'GENERATE', channel_id: '12', start_timestamp: '100', end_timestamp: '200',
  });
  const body = JSON.parse(result.stdout);
  assert.equal(body.data.page, 2);
  assert.equal(body.data.items[0].future_field, 'retained');
  assert.equal(body.data.items[0].properties.origin_model_name, 'requested-model');
  assert.equal(result.stderr, '');
});

test('Alfred keeps server order, returns task IDs and includes complete failure details', async (t) => {
  const { environment, state } = await fixture(t);
  const result = await run(['task', 'list', '--output-format', 'alfred'], environment);
  assert.equal(result.code, 0, result.stderr);
  const output = feedback(result);
  assert.equal(output.skipknowledge, true);
  assert.deepEqual(output.items.map((item: { arg: string }) => item.arg), ['task_queue', 'task_failed']);
  assert.equal(output.items[0].mods.cmd.arg, 'task_queue');
  assert.match(output.items[0].title, /^🟡 (?:\d+h )?(?:\d+m )?\d+s · requested-model$/);
  assert.match(output.items[0].subtitle, /^\d{2}\/\d{2}\/\d{4},? \d{2}:\d{2}:\d{2} · Sample Plugin · tester$/);
  assert.equal(output.items[1].title, '🔴 42s · upstream-model');
  assert.match(output.items[1].subtitle, /Failure reason: 上游失败 完整原因$/);
  assert.match(output.items[1].text.largetype, /上游失败\n完整原因/);
  assert.equal(state.requests[0]!.userId, undefined);
  state.mode = 'unknown-status';
  const unknown = feedback(await run(['task', 'list', '--output-format', 'alfred'], environment));
  assert.match(unknown.items[0].title, / · Unknown model$/);
  assert.match(unknown.items[0].subtitle, / · Unknown plugin · tester$/);
  assert.match(unknown.items[0].text.largetype, /VENDOR_PENDING/);
});

test('empty results and API failures produce distinct uncacheable feedback without leaking credentials', async (t) => {
  const { environment, state } = await fixture(t);
  state.mode = 'empty';
  const empty = await run(['task', 'list', '--output-format', 'alfred'], environment);
  assert.equal(empty.code, 0);
  assert.equal(feedback(empty).items[0].title, 'No task logs found');
  assert.equal(feedback(empty).items[0].valid, false);
  for (const mode of ['401', '403', 'business', 'malformed', 'invalid-json', 'missing-id']) {
    state.mode = mode;
    const before = state.requests.length;
    const result = await run(['task', 'list', '--output-format', 'alfred'], environment);
    assert.equal(result.code, 1, mode);
    assert.equal(feedback(result).items[0].title, 'Unable to load task logs');
    assert.equal(feedback(result).items[0].valid, false);
    assert.equal(state.requests.length - before, 1, mode);
    assert(!`${result.stdout}${result.stderr}`.includes('fake-admin-token'));
    assert(!`${result.stdout}${result.stderr}`.includes('upstream-secret'));
  }
});

test('invalid configuration and time range fail before sending a request', async (t) => {
  const { state, environment } = await fixture(t);
  for (const config of [
    { ...environment, MANAGE_TOKEN: '' }, { ...environment, BASE_URL: 'ftp://example.com' },
    { ...environment, USER_ID: 'not-an-id' }, { ...environment, MANAGE_TOKEN: 'token\ninjected' },
  ]) {
    const result = await run(['task', 'list', '--output-format', 'alfred'], config);
    assert.equal(result.code, 1);
    assert.match(feedback(result).items[0].subtitle, /Check configuration/);
  }
  const reversed = await run(['task', 'list', '--start-timestamp', '200', '--end-timestamp', '100'], environment);
  assert.equal(reversed.code, 1);
  assert.equal(reversed.stdout, '');
  assert.equal(state.requests.length, 0);
});

test('retry is bounded; debugging writes only request metadata to stderr', async (t) => {
  const { environment, state } = await fixture(t);
  state.mode = 'retry';
  const result = await run(['--debug', 'task', 'list'], environment);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(state.requests.length, 2);
  assert.match(result.stderr, /\[HTTP\] GET \/api\/task/);
  assert(!result.stderr.includes(environment.MANAGE_TOKEN));
  state.mode = '503';
  state.requests.length = 0;
  const failed = await run(['task', 'list'], environment);
  assert.equal(failed.code, 1);
  assert.equal(state.requests.length, 2);
  assert.equal(failed.stdout, '');
  state.mode = 'ok';
  const silent = await run(['task', 'list'], { ...environment, alfred_debug: '0' });
  assert.equal(silent.stderr, '');
  const debug = await run(['task', 'list'], { ...environment, alfred_debug: '1' });
  assert.match(debug.stderr, /\[HTTP\]/);
});

test('standalone runtime executes the actual plist Script Filter and preserves clipboard arguments', async (t) => {
  const { environment, state, directory } = await fixture(t);
  const runtime = join(directory, 'runtime');
  await cp(join(root, 'workflow'), runtime, { recursive: true });
  const bin = join(directory, 'bin');
  await mkdir(bin);
  await symlink(process.execPath, join(bin, 'node'));
  const env = { ...environment, PATH: `${bin}:/usr/bin:/bin` };
  const plist = spawnSync('python3', ['-c', 'import json,plistlib,sys; print(json.dumps(plistlib.load(open(sys.argv[1],"rb"))))', join(runtime, 'info.plist')], { encoding: 'utf8' });
  assert.equal(plist.status, 0, plist.stderr);
  const workflow = JSON.parse(plist.stdout);
  const filter = workflow.objects.find((object: { config?: { keyword?: string } }) => object.config?.keyword === 'natask');
  const destination = workflow.objects.find((object: { uid: string }) => object.uid === workflow.connections[filter.uid][0].destinationuid);
  const copyConnection = workflow.connections[filter.uid].find((connection: { modifiers: number }) => connection.modifiers === 1048576);
  const clipboard = workflow.objects.find((object: { uid: string }) => object.uid === copyConnection.destinationuid);
  const openURL = workflow.objects.find((object: { uid: string }) => object.uid === workflow.connections[destination.uid][0].destinationuid);
  assert.equal(filter.config.alfredfiltersresults, false);
  assert.equal(filter.config.scriptargtype, 1);
  assert.equal(filter.config.type, 0);
  assert.equal(destination.type, 'alfred.workflow.input.scriptfilter');
  assert.equal(destination.config.type, 0);
  assert.equal(destination.config.scriptargtype, 1);
  assert.equal(clipboard.type, 'alfred.workflow.output.clipboard');
  assert.equal(clipboard.config.clipboardtext, '{query}');
  const result = await run(['-c', filter.config.script, 'script-filter', ''], env, runtime, '/bin/bash');
  assert.equal(result.code, 0, result.stderr);
  const output = feedback(result);
  assert.equal(output.items[0].arg, task.task_id);
  assert.equal(clipboard.config.clipboardtext.replace('{query}', output.items[0].mods.cmd.arg), task.task_id);
  assert.equal(state.requests.at(-1)!.url.searchParams.get('task_id'), null);
  assert.equal(state.requests.at(-1)!.url.searchParams.get('page_size'), '20');
  const artifacts = await run(['-c', destination.config.script, 'artifact-filter', output.items[0].arg], env, runtime, '/bin/bash');
  assert.equal(artifacts.code, 0, artifacts.stderr);
  const artifact = feedback(artifacts).items[0];
  assert.equal(state.requests.at(-1)!.url.pathname, `/api/task/${task.task_id}/artifacts`);
  assert.equal(openURL.type, 'alfred.workflow.action.openurl');
  assert.equal(openURL.config.skipqueryencode, true);
  assert.equal(openURL.config.url.replace('{query}', artifact.arg), artifact.quicklookurl);
  assert.match(artifact.arg, /\?signature=fake-signed-link&expires=123$/);
  const specialId = 'task_带 空格 " $literal';
  const specialArtifacts = await run(['-c', destination.config.script, 'artifact-filter', specialId], env, runtime, '/bin/bash');
  assert.equal(specialArtifacts.code, 0, specialArtifacts.stderr);
  assert.equal(state.requests.at(-1)!.url.pathname, `/api/task/${encodeURIComponent(specialId)}/artifacts`);
  const query = 'task_带 空格 " $literal';
  const searched = await run(['-c', filter.config.script, 'script-filter', query], env, runtime, '/bin/bash');
  assert.equal(searched.code, 0, searched.stderr);
  assert.equal(state.requests.at(-1)!.url.searchParams.get('task_id'), query);
  const direct = await run(['task', 'list', '--output-format', 'alfred'], env, directory, join(runtime, 'cli.mjs'));
  assert.equal(direct.code, 0, direct.stderr);
  assert.equal(feedback(direct).items[0].arg, task.task_id);
  const missing = await run(['-c', filter.config.script, 'script-filter', ''], { ...env, MANAGE_TOKEN: '' }, runtime, '/bin/bash');
  assert.equal(missing.code, 1);
  assert.equal(feedback(missing).items[0].valid, false);
});

test('artifact requests preserve task IDs, auth headers and signed content URLs', async (t) => {
  const { environment, state } = await fixture(t);
  const taskId = 'task_with 空格/%';
  const result = await run(['--debug', 'task', 'artifacts', taskId, '--output-format', 'alfred'], { ...environment, USER_ID: '7' });
  assert.equal(result.code, 0, result.stderr);
  const output = feedback(result);
  assert.equal(output.items[0].title, 'Video · video');
  assert.equal(output.items[0].quicklookurl, output.items[0].arg);
  assert.match(output.items[0].arg, /\?signature=fake-signed-link&expires=123$/);
  assert.equal(state.requests[0]!.url.pathname, `/api/task/${encodeURIComponent(taskId)}/artifacts`);
  assert.equal(state.requests[0]!.authorization, 'Bearer fake-admin-token');
  assert.equal(state.requests[0]!.userId, '7');
  assert(!result.stderr.includes('fake-signed-link'));
  assert(!result.stderr.includes('fake-admin-token'));
  const json = await run(['task', 'artifacts', taskId], environment);
  assert.equal(json.code, 0, json.stderr);
  assert.equal(JSON.parse(json.stdout).data.task_id, taskId);
});

test('artifact empty states, legacy results and permission errors retain their output contracts', async (t) => {
  const { environment, state } = await fixture(t);
  state.artifactMode = 'empty';
  const empty = await run(['task', 'artifacts', 'task_queue', '--output-format', 'alfred'], environment);
  assert.equal(empty.code, 0);
  assert.equal(feedback(empty).items[0].title, 'No artifacts available');
  assert.equal(feedback(empty).items[0].valid, false);
  state.artifactMode = 'legacy';
  const legacy = await run(['task', 'artifacts', 'task_queue', '--output-format', 'alfred'], environment);
  assert.equal(legacy.code, 0, legacy.stderr);
  assert.deepEqual(feedback(legacy).items.map((item: { title: string }) => item.title), ['Video', 'Legacy song']);
  for (const mode of ['401', '403', '404', 'business', 'unsafe', 'mismatch']) {
    state.artifactMode = mode;
    const before = state.requests.length;
    const result = await run(['task', 'artifacts', 'task_queue', '--output-format', 'alfred'], environment);
    assert.equal(result.code, 1, mode);
    assert.equal(state.requests.length - before, 1);
    assert.equal(feedback(result).items[0].title, 'Unable to load task artifacts');
    assert.equal(feedback(result).items[0].valid, false);
    if (mode === '403' || mode === 'business') assert.match(feedback(result).items[0].subtitle, /usage:read/);
    assert(!`${result.stdout}${result.stderr}`.includes('fake-admin-token'));
    assert(!`${result.stdout}${result.stderr}`.includes('fake-signed-link'));
  }
  state.artifactMode = '403';
  const jsonError = await run(['task', 'artifacts', 'task_queue'], environment);
  assert.equal(jsonError.code, 1);
  assert.equal(jsonError.stdout, '');
  state.mode = '403';
  const taskError = await run(['task', 'list', '--output-format', 'alfred'], environment);
  assert.match(feedback(taskError).items[0].subtitle, /log:read/);
});
