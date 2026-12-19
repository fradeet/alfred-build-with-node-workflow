import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cp, mkdtemp, mkdir, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import metadata from '../package.json' with { type: 'json' };

const execute = promisify(execFile);

const userAgent = `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)`;

interface RecordedRequest {
  method: string | undefined;
  url: string | undefined;
  userAgent: string | undefined;
  authorization: string | undefined;
  body: unknown;
}

function readBody(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let data = '';
    request.setEncoding('utf8');
    request.on('data', (chunk: string) => { data += chunk; });
    request.on('end', () => {
      try { resolve(data ? JSON.parse(data) : null); }
      catch (error) { resolve(data); reject(error); }
    });
    request.on('error', reject);
  });
}

const okData = [
  {
    id: 12, name: 'ちょびっツ', name_cn: '人形电脑天使心', date: '2002-04-02',
    rating: { score: 7.6 }, platform: 'TV', summary: 'ignored field',
  },
  { id: 408, name: 'CLANNAD', name_cn: '', date: null, rating: { score: 8.1 } },
  { id: 55, name: 'Minimal', name_cn: '' },
];

// Apply the update/replace commands the way Alfred would: merged per component ID.
function applyResponse(components: Map<string, any>, response: any): void {
  const updates: Record<string, Record<string, unknown>> = response.update?.ids ?? {};
  for (const [id, props] of Object.entries(updates)) {
    const current: Record<string, unknown> = components.get(id) ?? {};
    components.set(id, { ...current, ...props });
  }
  const replacements: Record<string, any> = response.replace?.ids ?? {};
  for (const [id, component] of Object.entries(replacements)) {
    components.set(id, component);
  }
}

test('workflow runtime executes UI bindings against a mock Bangumi API', async t => {
  const root = await mkdtemp(join(tmpdir(), 'bangumi-search-test-'));
  const runtime = join(root, 'workflow');
  await cp(new URL('../workflow/', import.meta.url), runtime, { recursive: true });
  await mkdir(join(root, 'bin'));
  await symlink(process.execPath, join(root, 'bin/node'));
  const ui = JSON.parse(await readFile(join(runtime, 'bangumi-search.alfredui/ui.json'), 'utf8'));
  const cwd = join(runtime, 'bangumi-search.alfredui');
  const cli = join(cwd, 'scripts/cli.mjs');

  const requests: RecordedRequest[] = [];
  let mode = 'ok';
  let disconnect = false;
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    requests.push({
      method: request.method,
      url: request.url,
      userAgent: request.headers['user-agent'],
      authorization: request.headers.authorization,
      body,
    });
    if (disconnect) { request.socket.destroy(); return; }
    const json = (status: number, payload: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
    };
    switch (mode) {
      case 'ok': json(200, { total: okData.length, limit: 20, offset: 0, data: okData }); break;
      case 'empty': json(200, { total: 0, limit: 20, offset: 0, data: [] }); break;
      case 'partial': json(200, { data: [{ id: -1, name: 'bad' }, okData[0]] }); break;
      case 'malformed': json(200, 'not json'); break;
      case 'invalid-shape': json(200, { data: 'nope' }); break;
      case 'error500': json(500, { title: 'Internal Server Error', description: 'boom' }); break;
      case 'error400': json(400, { title: 'Bad Request', description: 'nope' }); break;
      default: json(200, {});
    }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const env = {
    ...process.env,
    PATH: `${join(root, 'bin')}:/usr/bin:/bin`,
    BANGUMI_API_ENDPOINT: `http://127.0.0.1:${address.port}`,
  };

  let lastExitCode = 0;
  const run = async (args: string[]) => {
    lastExitCode = 0;
    try {
      const result = await execute(cli, args, { cwd, env, timeout: 15_000 });
      return JSON.parse(result.stdout);
    } catch (error) {
      const result = error as { code: number; stdout: string };
      lastExitCode = result.code;
      return JSON.parse(result.stdout) as unknown;
    }
  };

  const walk = (value: any): any[] => value && typeof value === 'object'
    ? [value, ...Object.values(value).flatMap(walk)] : [];
  const components = walk(ui);
  const byId = (id: string) => {
    const found = components.filter(value => value.id === id);
    assert.equal(found.length, 1, `component ${id} must exist exactly once`);
    return found[0];
  };
  const searchField = byId('searchField');
  const searchButton = byId('searchButton');
  const resultsList = byId('resultsList');
  const detailSlot = byId('detailSlot');
  const searchScript = searchField.events[0].action[1];
  const substitute = (args: string[], replacements: Record<string, string>) =>
    args.map(arg => replacements[arg] ?? arg);
  const searchArgs = (query: string) => substitute(searchScript.args, { '{value:searchField.text}': query });
  const openArgs = (uid: string) => substitute(resultsList.events[0].action.args, { '{value:self.selected.uid}': uid });

  try {
    await t.test('help and argument validation', async () => {
      for (const args of [[], ['--help'], ['search', '--help'], ['open', '--help']]) {
        const result = await execute(cli, args, { cwd, env });
        assert.match(result.stdout, /Usage:/);
      }
      for (const args of [['unknown'], ['search'], ['open'], ['search', 'a', 'b'], ['open', '1', '2'], ['search', '--unknown']]) {
        await assert.rejects(execute(cli, args, { cwd, env }), (error: any) => error.code === 1);
      }
    });

    await t.test('ui.json declares the required bindings and initial state', () => {
      assert.equal(searchField.type, 'textfield');
      assert.equal(searchField.placeholder, 'Search anime');
      assert.deepEqual(searchButton.events[0].action[1].args, searchScript.args);
      assert.equal(searchScript.src, 'scripts/cli.mjs');
      assert.equal(searchScript.async, true);
      assert.deepEqual(searchScript.args, ['search', '--', '{value:searchField.text}']);
      assert.equal(resultsList.type, 'dataview');
      assert.equal(resultsList.hidden, true);
      assert.equal(resultsList.behaviour.selection.allowempty, true);
      assert.deepEqual(resultsList.data.src, []);
      assert.equal(resultsList.events[0].triggers, 'changed');
      assert.deepEqual(resultsList.events[0].action.args, ['open', '{value:self.selected.uid}']);
      assert.equal(byId('noticeView').hidden, undefined);
      assert.equal(byId('noticeIcon').text, '🔍');
      assert.equal(byId('noticeText').text, '从上方开始搜索');
      assert.equal(detailSlot.type, 'view');
      assert.equal(detailSlot.components, undefined);
      const openButton = components.find(value => value.id === 'openInBrowserButton');
      assert.equal(openButton, undefined);
      const ids = components.filter(value => typeof value.id === 'string').map(value => value.id);
      assert.equal(new Set(ids).size, ids.length, 'component IDs must be unique');
    });

    await t.test('blank keyword only plays a sound and never sends a request', async () => {
      const before = requests.length;
      const response = await run(searchArgs('   '));
      assert.equal(requests.length, before);
      assert.equal(lastExitCode, 0);
      assert.deepEqual(response.sound, { src: 'Basso' });
      assert.deepEqual(response.update.ids.searchButton, { text: 'Search', enabled: true });
      assert.deepEqual(response.update.ids.searchField, { enabled: true, focus: true });
    });

    await t.test('successful search renders rows through the UI binding', async () => {
      mode = 'ok';
      const response = await run(searchArgs('CLANNAD'));
      assert.equal(lastExitCode, 0);
      assert.equal(requests.length, 1);
      const request = requests[0]!;
      assert.equal(request.method, 'POST');
      assert.equal(request.url, '/v0/search/subjects?limit=20');
      assert.equal(request.userAgent, userAgent);
      assert.equal(request.authorization, undefined);
      assert.deepEqual(request.body, { keyword: 'CLANNAD', filter: { type: [2] } });
      const ids = response.update.ids;
      assert.deepEqual(ids.noticeView, { hidden: true });
      assert.deepEqual(ids.resultsList.hidden, false);
      assert.equal(ids.resultsList.select, '');
      assert.deepEqual(ids.searchButton, { text: 'Search', enabled: true });
      const rows = ids.resultsList.data.src;
      assert.deepEqual(rows, [
        { uid: '12', 'resultTitle.text': '人形电脑天使心', 'resultSubtitle.text': 'ちょびっツ · 2002-04-02 · ★ 7.6' },
        { uid: '408', 'resultTitle.text': 'CLANNAD', 'resultSubtitle.text': '★ 8.1' },
        { uid: '55', 'resultTitle.text': 'Minimal', 'resultSubtitle.text': '' },
      ]);
    });

    await t.test('empty result set shows the no-results notice', async () => {
      mode = 'empty';
      const response = await run(searchArgs('zzzz'));
      assert.equal(lastExitCode, 0);
      assert.deepEqual(response.update.ids.noticeView, { hidden: false });
      assert.equal(response.update.ids.noticeIcon.text, '🔍');
      assert.equal(response.update.ids.noticeText.text, 'No results for “zzzz”');
      assert.deepEqual(response.update.ids.resultsList, { hidden: true, data: { src: [] }, select: '' });
    });

    await t.test('invalid rows are dropped but valid ones survive', async () => {
      mode = 'partial';
      const response = await run(searchArgs('CLANNAD'));
      assert.equal(lastExitCode, 0);
      const rows = response.update.ids.resultsList.data.src;
      assert.equal(rows.length, 1);
      assert.equal(rows[0].uid, '12');
    });

    for (const [name, expectedRequests] of [['malformed', 1], ['invalid-shape', 1], ['error500', 2], ['error400', 1], ['disconnect', 2]] as const) {
      await t.test(`${name} response fails with an error notice and non-zero exit`, async () => {
        mode = name;
        disconnect = name === 'disconnect';
        const before = requests.length;
        const response = await run(searchArgs('CLANNAD'));
        disconnect = false;
        assert.equal(lastExitCode, 1);
        assert.equal(requests.length - before, expectedRequests, 'unexpected retry count');
        assert.deepEqual(response.update.ids.noticeView, { hidden: false });
        assert.equal(response.update.ids.noticeIcon.text, '⚠️');
        assert.match(response.update.ids.noticeText.text, /Unable to search|Search failed/);
        assert.deepEqual(response.update.ids.searchButton, { text: 'Search', enabled: true });
      });
    }

    await t.test('open renders the detail panel only for a positive integer', async () => {
      mode = 'ok';
      const response = await run(openArgs('12'));
      assert.equal(lastExitCode, 0);
      assert.deepEqual(Object.keys(response), ['replace']);
      const panel = response.replace.ids.detailSlot;
      assert.equal(panel.id, 'detailSlot');
      assert.deepEqual(panel.constraints, { region: 'centre' });
      const [button, web] = panel.components;
      assert.equal(button.id, 'openInBrowserButton');
      assert.equal(button.text, '用浏览器打开');
      assert.deepEqual(button.events[0].action.variables, { url: '{value:subjectWeb.src}' });
      assert.deepEqual(button.events[0].action.src.open, { type: 'url', src: '{var:url}' });
      assert.equal(web.id, 'subjectWeb');
      assert.equal(web.type, 'webkitview');
      assert.equal(web.src, 'https://bangumi.tv/subject/12');
      for (const uid of ['', '0', 'abc', '-1', '1.5']) {
        const ignored = await run(openArgs(uid));
        assert.equal(lastExitCode, 0);
        assert.deepEqual(ignored, {});
      }
    });

    await t.test('sequential searches keep the detail panel and unique IDs', () => {
      const tree = new Map<string, any>();
      for (const component of components) {
        if (typeof component.id === 'string') tree.set(component.id, component);
      }
      mode = 'ok';
      const first = { update: { ids: {
        noticeView: { hidden: true },
        resultsList: { hidden: false, select: '', data: { src: [{ uid: '12', 'resultTitle.text': 'X' }] } },
      } } };
      applyResponse(tree, first);
      assert.equal(tree.get('noticeView').hidden, true);
      assert.equal(tree.get('resultsList').hidden, false);
      const open = { replace: { ids: { detailSlot: {
        id: 'detailSlot', type: 'view', layout: 'border',
        components: [{ id: 'openInBrowserButton', type: 'button' }, { id: 'subjectWeb', type: 'webkitview' }],
      } } } };
      applyResponse(tree, open);
      const panel = tree.get('detailSlot');
      applyResponse(tree, first);
      assert.equal(tree.get('detailSlot'), panel, 'a new search must not touch the detail panel');
      applyResponse(tree, open);
      const ids = [...tree.keys()];
      assert.equal(new Set(ids).size, ids.length);
    });
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }
});
