import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cp, mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseStream } from '../src/stream.ts';

const execute = promisify(execFile);

// Model MarkdownArea's documented fragment semantics, rather than only inspecting JSON.
function applyMarkdown(fragments: string[], response: any): void {
  const update = response.update?.ids?.chatArea;
  if (update?.text === undefined) return;
  switch (update.behaviour?.mode ?? 'replace') {
    case 'replace': fragments.splice(0, fragments.length, update.text); break;
    case 'append': fragments.push(update.text); break;
    case 'replacelast': fragments.splice(Math.max(0, fragments.length - 1), 1, update.text); break;
    default: assert.fail('Unexpected Markdown update mode');
  }
}

test('SSE parser consumes complete events, CRLF, errors and DONE', () => {
  const first = 'data: {"choices":[{"delta":{"content":"你好"}}]}\r\n\r\n';
  assert.deepEqual(parseStream(first + 'data: {"choices":'), { text: '你好', finished: false });
  assert.deepEqual(parseStream(first + 'data: [DONE]\n\n'), { text: '你好', finished: true });
  assert.equal(parseStream('data: {"error":{"message":"Denied"}}\n\n').error, 'Denied');
  assert.equal(parseStream('{"error":{"message":"Denied"}}').error, 'Denied');
  assert.equal(parseStream('data: invalid\n\n').error, 'Invalid streaming response');
});

test('isolated runtime executes UI bindings and handles streaming lifecycle', async t => {
  const root = await mkdtemp(join(tmpdir(), 'brain-outsourcing-test-'));
  const runtime = join(root, 'workflow');
  await cp(new URL('../workflow/', import.meta.url), runtime, { recursive: true });
  await mkdir(join(root, 'bin'));
  await symlink(process.execPath, join(root, 'bin/node'));
  const ui = JSON.parse(await readFile(join(runtime, 'chatwindow.alfredui/ui.json'), 'utf8'));
  const cwd = join(runtime, 'chatwindow.alfredui');
  const cli = join(cwd, 'scripts/cli.mjs');
  const requests: { model: string; messages: { role: string; content: string }[]; stream: boolean }[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    assert.equal(req.headers.authorization, 'Bearer test-key');
    if (req.url === '/error') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end('{"error":{"message":"Invalid credentials"}}'); return;
    }
    if (req.url === '/disconnect') { req.socket.destroy(); return; }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write('data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n');
    if (req.url === '/stall' || req.url === '/stop') return;
    await delay(80);
    if (req.url === '/incomplete') { res.end(); return; }
    res.write('data: {"choices":[{"delta":{"content":" 世界"},');
    await delay(80);
    res.end('"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const env = {
    ...process.env, PATH: `${join(root, 'bin')}:/usr/bin:/bin`,
    alfred_workflow_cache: join(root, 'cache'), alfred_workflow_data: join(root, 'data'),
    api_endpoint: `${base}/ok`, api_key: 'test-key', model_id: 'test-model', max_context: '2', timeout_seconds: '1',
  };
  let lastExitCode = 0;
  const run = async (args: string[], overrides = {}) => {
    lastExitCode = 0;
    try {
      const result = await execute(cli, args, { cwd, env: { ...env, ...overrides }, timeout: 5000 });
      return JSON.parse(result.stdout);
    } catch (error) {
      const result = error as { code: number; stdout: string };
      if (!['poll', 'submit'].includes(args[1]!) || result.code !== 1) throw error;
      lastExitCode = result.code;
      return JSON.parse(result.stdout);
    }
  };
  const walk = (value: any): any[] => value && typeof value === 'object'
    ? [value, ...Object.values(value).flatMap(walk)] : [];
  const components = walk(ui);
  const list = components.find(value => value.id === 'chatList' && value.type === 'dataview');
  const [submitBinding, followupBinding] = ui.variables.submit_prompt;
  assert.equal(submitBinding.src, 'scripts/cli.mjs');
  assert.deepEqual(followupBinding, { type: 'json', src: '{var:submission_followup}' });
  const submitArgs = (file: string, prompt: string) => submitBinding.args.map((arg: string) =>
    arg === '{var:current_chat_file}' ? file : arg === '{value:promptField.text}' ? prompt : arg);
  const submit = (file: string, prompt: string, endpoint = '/ok') => run(
    submitArgs(file, prompt),
    { api_endpoint: base + endpoint },
  );
  const applySubmission = (fragments: string[], response: any) => {
    applyMarkdown(fragments, response);
    applyMarkdown(fragments, response.variables.submission_followup);
  };
  const poll = (variables: any, stop = false) => run(ui.pulse.args.map((arg: string) =>
    arg === '{var:current_chat_file}' ? variables.current_chat_file : arg === '{var:stream_id}' ? variables.stream_id : arg),
    { stop_streaming: stop ? '1' : '0' });
  const finish = async (variables: any, stop = false, fragments?: string[]) => {
    for (let i = 0; i < 60; i++) {
      const response = await poll(variables, stop);
      if (fragments) applyMarkdown(fragments, response);
      if (response.pulse?.interval === 0) return response;
      await delay(40);
    }
    assert.fail('Stream did not finish');
  };
  try {
    await t.test('CLI help and invalid arguments', async () => {
      for (const args of [[], ['--help'], ['chat', '--help'], ['chat', 'submit', '--help']]) {
        assert.match((await execute(cli, args, { cwd, env })).stdout, /Usage:/);
      }
      for (const args of [['unknown'], ['chat', 'submit'], ['chat', 'list', 'extra'], ['chat', 'list', '--unknown']]) {
        await assert.rejects(execute(cli, args, { cwd, env }), (error: any) => error.code === 1);
      }
    });
    await t.test('first launch, blank input and missing assistant', async () => {
      assert.deepEqual((await run(list.events[0].action[0].args)).update.ids.chatList.data.src, []);
      assert.deepEqual(await submit('', ' \n '), { sound: { src: 'Basso' }, variables: { submission_followup: {} } });
      await mkdir(env.alfred_workflow_data, { recursive: true });
      const path = join(env.alfred_workflow_data, 'empty.json');
      await writeFile(path, '[{"role":"user","content":"Only question"}]');
      assert.equal((await run(['chat', 'copy', path])).variables.last_response, '');
      await writeFile(join(env.alfred_workflow_data, 'broken.json'), 'invalid');
      assert.equal((await run(['chat', 'list'])).update.ids.chatList.data.src.length, 1);
    });
    await t.test('complete, reload, copy, context limit and duplicate pulse', async () => {
      const initial = await submit('', 'Question\nsecond line');
      const fragments = ['Previously displayed conversation'];
      applySubmission(fragments, initial);
      assert.equal(fragments.length, 3);
      assert.equal(fragments.at(-1), '…');
      const questionFragment = fragments[1];
      assert.ok(questionFragment!.includes('> Question  \n> second line'));
      const variables = initial.variables;
      assert.equal(initial.update.ids.chatList.data.modify.insert.src[0].uid, variables.current_chat_file);
      const done = await finish(variables, false, fragments);
      assert.deepEqual(fragments, ['Previously displayed conversation', questionFragment, 'Hello 世界']);
      assert.equal(done.update.ids.chatArea.text, 'Hello 世界');
      assert.equal(done.update.ids.promptField.enabled, true);
      const history = JSON.parse(await readFile(variables.current_chat_file, 'utf8'));
      assert.deepEqual(history.map((m: any) => m.role), ['user', 'assistant']);
      await poll(variables);
      assert.equal(JSON.parse(await readFile(variables.current_chat_file, 'utf8')).length, 2);
      const loadArgs = list.events[1].action.args.map((arg: string) => arg === '{value:self.selected.uid}' ? variables.current_chat_file : arg);
      assert.match((await run(loadArgs)).update.ids.chatArea.text, /Hello 世界/);
      const copyButton = components.find(value => value.id === 'chatListCopyButton');
      const copyArgs = copyButton.events[0].action[0].args.map((arg: string) => arg === '{data:uid}' ? variables.current_chat_file : arg);
      assert.equal((await run(copyArgs)).variables.last_response, 'Hello 世界');
      const next = await submit(variables.current_chat_file, 'Next');
      applySubmission(fragments, next);
      await finish(next.variables, false, fragments);
      assert.equal(fragments.length, 5);
      assert.match(fragments[3]!, /Next/);
      assert.equal(fragments[1], questionFragment);
      assert.equal(requests.at(-1)?.messages.length, 2);
      assert.equal(requests.at(-1)?.model, 'test-model');
      assert.equal(requests.at(-1)?.stream, true);
      await finish((await submit(variables.current_chat_file, '--help')).variables);
      assert.equal(requests.at(-1)?.messages.at(-1)?.content, '--help');
    });
    await t.test('pre-stream failures preserve loaded history, input and skip stale placeholders', async () => {
      const path = join(env.alfred_workflow_data, 'submission-error.json');
      for (const [endpoint, history] of [
        ['invalid endpoint', '[{"role":"assistant","content":"Existing answer"}]'],
        [`${base}/ok`, 'broken history'],
      ]) {
        await writeFile(path, history!);
        const fragments = ['Loaded question and existing answer'];
        const response = await run(submitArgs(path, 'Keep this draft'), { api_endpoint: endpoint });
        assert.equal(lastExitCode, 1);
        assert.deepEqual(response.variables.submission_followup, {});
        assert.equal(response.update.ids.promptField.text, undefined);
        assert.equal(response.variables.current_chat_file, undefined);
        applySubmission(fragments, response);
        assert.equal(fragments[0], 'Loaded question and existing answer');
        assert.equal(fragments.length, 2);
        assert.match(fragments[1]!, /Unable to complete chat action/);
        assert.equal(await readFile(path, 'utf8'), history);
      }
      const fragments = ['Loaded history'];
      applySubmission(fragments, await submit('', ' '));
      assert.deepEqual(fragments, ['Loaded history']);
    });
    for (const [endpoint, expected] of [
      ['/error', 'Invalid credentials'], ['/disconnect', '[Request Failed]'],
      ['/stall', '[Connection Stalled]'], ['/stop', '[Answer Interrupted]'], ['/incomplete', '[Incomplete Response]'],
    ]) {
      await t.test(endpoint!, async () => {
        const initial = await submit('', 'test', endpoint);
        const fragments: string[] = [];
        applySubmission(fragments, initial);
        const questionFragment = fragments[0];
        if (endpoint === '/stop') await delay(150);
        const done = await finish(initial.variables, endpoint === '/stop', fragments);
        assert.equal(fragments.length, 2);
        assert.equal(fragments[0], questionFragment);
        assert.equal(lastExitCode, endpoint === '/stop' ? 0 : 1);
        assert.ok(done.update.ids.chatArea.text.includes(expected));
        assert.equal(done.update.ids.chatList.enabled, true);
        assert.equal(done.pulse.interval, 0);
        if (endpoint === '/stop' || endpoint === '/stall') {
          const messages = JSON.parse(await readFile(initial.variables.current_chat_file, 'utf8'));
          assert.equal(messages.at(-1).content, 'Hello');
        }
        const session = join(env.alfred_workflow_cache, 'streams', initial.variables.stream_id);
        for (let i = 0; i < 40; i++) {
          try { await readFile(join(session, 'result.json'), 'utf8'); break; }
          catch { await delay(25); }
        }
        assert.ok(JSON.parse(await readFile(join(session, 'result.json'), 'utf8')));
      });
    }
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await delay(100);
    await rm(root, { recursive: true, force: true });
  }
});
