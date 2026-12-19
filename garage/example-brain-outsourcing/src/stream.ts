import { spawn } from 'node:child_process';
import { open, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { JSONActions } from 'alfred-ui-types';
import { atomicWrite, environment, readChat, type Message } from './history.ts';
import { ready, streaming } from './feedback.ts';

interface State { chatFile: string; pid: number; timeout: number; completed: boolean }
interface Request { endpoint: string; key: string; model: string; messages: Message[]; timeout: number }

function directory(id: string): string {
  if (!/^[\da-f-]{36}$/.test(id)) throw new Error('Invalid stream ID');
  return join(environment('alfred_workflow_cache'), 'streams', id);
}

function integer(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Invalid configuration: ${name}`);
  return value;
}

export async function submit(path: string, prompt: string, entrypoint: string): Promise<JSONActions> {
  if (!prompt.trim()) return { sound: { src: 'Basso' } };
  const endpoint = new URL(environment('api_endpoint'));
  if (!['http:', 'https:'].includes(endpoint.protocol)) throw new Error('API endpoint must use HTTP or HTTPS');
  const request: Request = {
    endpoint: endpoint.href, key: process.env.api_key || 'dummy-key', model: environment('model_id'),
    timeout: integer('timeout_seconds', 10), messages: [],
  };
  const maxContext = integer('max_context', 24);
  const now = new Date();
  const timestamp = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
    .map(part => String(part).padStart(2, '0')).join('.');
  const chatFile = path || join(environment('alfred_workflow_data'), `${timestamp}-${randomUUID()}.json`);
  const messages = [...await readChat(chatFile, !path), { role: 'user', content: prompt }];
  request.messages = messages.slice(-maxContext);
  const id = randomUUID();
  const dir = directory(id);
  await atomicWrite(join(dir, 'state.json'), { chatFile, pid: 0, timeout: request.timeout, completed: false } satisfies State);
  const file = await open(join(dir, 'stream.txt'), 'w', 0o600);
  await file.close();
  // Save history before the worker can finish or the first pulse can run.
  await atomicWrite(chatFile, messages);
  const worker = spawn(process.execPath, [entrypoint, 'stream-worker', id], {
    detached: true, stdio: ['pipe', 'ignore', 'ignore'],
  });
  await new Promise<void>((resolve, reject) => { worker.once('spawn', resolve); worker.once('error', reject); });
  if (!worker.pid) throw new Error('Could not start streaming worker');
  try {
    await atomicWrite(join(dir, 'state.json'), { chatFile, pid: worker.pid, timeout: request.timeout, completed: false } satisfies State);
    await new Promise<void>((resolve, reject) => {
      worker.stdin!.once('error', reject);
      worker.stdin!.end(JSON.stringify(request), resolve);
    });
  } catch (error) {
    worker.kill('SIGTERM');
    throw error;
  } finally {
    worker.unref();
  }
  return streaming(chatFile, id, prompt, !path);
}

// The detached worker reports curl's exit status, including errors with an empty body.
// Credentials travel over stdin rather than appearing in the process arguments.
export async function runWorker(id: string): Promise<void> {
  const dir = directory(id);
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const request = JSON.parse(input) as Request;
  const output = await open(join(dir, 'stream.txt'), 'w', 0o600);
  const child = spawn('/usr/bin/curl', [
    '--silent', '--show-error', '--no-buffer', '--fail-with-body',
    '--connect-timeout', String(request.timeout), '--speed-limit', '1', '--speed-time', String(request.timeout),
    '--config', '-',
  ], { stdio: ['pipe', output.fd, 'pipe'] });
  // Do not persist curl diagnostics: URLs and remote responses may contain secrets.
  child.stderr!.resume();
  const stop = () => { child.kill('SIGTERM'); };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  try {
    const completion = new Promise<number | null>((resolve, reject) => {
      child.once('error', reject); child.once('close', resolve);
    });
    child.stdin!.on('error', () => {});
    child.stdin!.end([
      `url = ${JSON.stringify(request.endpoint)}`,
      `header = ${JSON.stringify('Content-Type: application/json')}`,
      `header = ${JSON.stringify(`Authorization: Bearer ${request.key}`)}`,
      `data = ${JSON.stringify(JSON.stringify({ model: request.model, messages: request.messages, stream: true }))}`,
    ].join('\n'));
    await atomicWrite(join(dir, 'result.json'), { code: await completion });
  } catch {
    await atomicWrite(join(dir, 'result.json'), { code: -1 });
  } finally {
    process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop);
    await output.close();
  }
}

export function parseStream(source: string): { text: string; finished: boolean; error?: string } {
  let text = ''; let finished = false;
  if (source.trimStart().startsWith('{')) {
    try {
      const value = JSON.parse(source);
      return { text, finished: true, error: typeof value.error?.message === 'string' ? value.error.message : 'Unexpected API response' };
    } catch { return { text, finished }; }
  }
  // Only consume complete SSE events; a pulse may read in the middle of a JSON token.
  const events = source.replaceAll('\r\n', '\n').split('\n\n');
  events.pop();
  for (const event of events) {
    const data = event.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
    if (!data) continue;
    if (data === '[DONE]') { finished = true; continue; }
    try {
      const value = JSON.parse(data);
      if (typeof value.error?.message === 'string') return { text, finished: true, error: value.error.message };
      const choice = value.choices?.[0];
      if (typeof choice?.delta?.content === 'string') text += choice.delta.content;
      if (choice?.finish_reason) finished = true;
    } catch { return { text, finished: true, error: 'Invalid streaming response' }; }
  }
  return { text, finished };
}

export async function poll(chatFile: string, id: string): Promise<JSONActions> {
  const dir = directory(id);
  const state = JSON.parse(await readFile(join(dir, 'state.json'), 'utf8')) as State;
  if (state.chatFile !== chatFile) throw new Error('Stream does not belong to this chat');
  if (state.completed) return { pulse: { interval: 0 } };
  const source = await readFile(join(dir, 'stream.txt'), 'utf8');
  const parsed = parseStream(source);
  let result: { code: number | null } | undefined;
  try { result = JSON.parse(await readFile(join(dir, 'result.json'), 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  const stopped = process.env.stop_streaming === '1';
  const stalled = Date.now() - (await stat(join(dir, 'stream.txt'))).mtimeMs > state.timeout * 1000;
  let suffix = parsed.error;
  if (!parsed.finished) {
    if (stopped) suffix = '[Answer Interrupted]';
    else if (stalled || result?.code === 28) suffix = '[Connection Stalled]';
    else if (result) suffix = result.code === 0 ? '[Incomplete Response]' : '[Request Failed]';
  }
  if (!parsed.finished && !suffix) return { update: { ids: { chatArea: {
    text: parsed.text || '…', behaviour: { mode: 'replacelast', scroll: 'end' },
  } } } };
  if (!result && state.pid > 0) {
    try { process.kill(state.pid, 'SIGTERM'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error; }
  }
  if (parsed.text) await atomicWrite(chatFile, [...await readChat(chatFile), { role: 'assistant', content: parsed.text }]);
  await atomicWrite(join(dir, 'state.json'), { ...state, completed: true });
  if (suffix && !stopped) process.exitCode = 1;
  return ready([parsed.text, suffix].filter(Boolean).join(' '));
}
