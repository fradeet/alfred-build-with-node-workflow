import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { TestContext } from 'node:test';
import { loadConfig } from '../src/config.ts';
import metadata from '../package.json' with { type: 'json' };

export const root = fileURLToPath(new URL('../', import.meta.url));

export async function run(args: string[], environment: NodeJS.ProcessEnv = {}, executable = process.execPath, workingDirectory = root) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(executable, args, { cwd: workingDirectory, env: { ...process.env, ...environment } });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

export async function fixture(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'kikoeru-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const state = {
    logins: 0,
    validations: 0,
    reviews: 0,
    covers: 0,
    loginStatus: 200,
    validationStatus: 200,
    reviewStatus: 200,
    rejectReviewOnce: false,
    rejectToken: '',
    coverStatus: 200,
    malformed: false,
    empty: false,
    filters: [] as string[],
    reviewQueries: [] as string[],
    loginBodies: [] as unknown[],
  };
  const server = createServer(async (request, response) => {
    assert.equal(request.headers['user-agent'], `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)`);
    const url = new URL(request.url!, 'http://localhost');
    let body: unknown = {};
    let status = 200;
    response.setHeader('content-type', 'application/json');
    if (url.pathname === '/api/auth/me' && request.method === 'POST') {
      state.logins++;
      let data = '';
      for await (const chunk of request) data += chunk;
      state.loginBodies.push(JSON.parse(data));
      status = state.loginStatus;
      body = status === 200 ? { token: `secret-token-${state.logins}` } : { error: 'secret-password' };
    } else if (url.pathname === '/api/auth/me') {
      state.validations++;
      status = state.validationStatus;
      body = { user: { name: 'test-user', group: 'user' }, auth: true };
    } else if (url.pathname === '/api/review') {
      state.reviews++;
      state.filters.push(url.searchParams.get('filter')!);
      state.reviewQueries.push(url.search);
      status = (state.rejectReviewOnce && state.reviews === 1)
        || (state.rejectToken && request.headers.authorization === `Bearer ${state.rejectToken}`) ? 401 : state.reviewStatus;
      body = state.malformed ? { works: 'invalid' } : {
        works: state.empty ? [] : [{ id: 1234567, title: 'Test work', tags: [{ name: 'Tag' }, { name: null }] }],
        pagination: { currentPage: 1, pageSize: 12, totalCount: state.empty ? 0 : 1 },
      };
    } else if (url.pathname === '/api/cover/1234567') {
      state.covers++;
      status = state.coverStatus;
      response.statusCode = status;
      response.setHeader('content-type', status === 200 ? 'image/jpeg' : 'application/json');
      response.end(status === 200 ? Buffer.from([0xff, 0xd8, 0xff, 0xd9]) : '{}');
      return;
    } else {
      status = 404;
    }
    response.statusCode = status;
    response.end(JSON.stringify(body));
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
  if (!address || typeof address === 'string') throw new Error('Missing test server address');
  const origin = `http://127.0.0.1:${address.port}`;
  const environment = {
    KIKOERU_API_ENDPOINT: `${origin}/api/`,
    KIKOERU_FRONTEND_URL: origin,
    KIKOERU_USERNAME: 'test-user',
    KIKOERU_PASSWORD: 'secret-password',
    alfred_workflow_cache: directory,
  };
  return { directory, state, environment, config: loadConfig(environment) };
}
