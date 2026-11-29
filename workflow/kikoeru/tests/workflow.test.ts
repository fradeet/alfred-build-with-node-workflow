import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { run, root, fixture } from './helpers.ts';

test('packaged workflow preserves Alfred connections and runs without workspace dependencies', async (t) => {
  const packaged = await run(['scripts/package.ts']);
  assert.equal(packaged.code, 0, packaged.stderr);
  const staging = join(root, 'dist/package');
  assert.deepEqual((await readdir(staging)).sort(), ['LICENSE', 'README.md', 'THIRD_PARTY_LICENSES.txt', 'cli.mjs', 'info.plist', 'run.sh'].sort());
  const plist = await run(['-convert', 'json', '-o', '-', join(staging, 'info.plist')], {}, '/usr/bin/plutil');
  assert.equal(plist.code, 0, plist.stderr);
  const data = JSON.parse(plist.stdout);
  assert.equal(data.bundleid, 'top.fradeet.kikoeru');
  assert.equal(data.objects.length, 16);
  const uids = new Set(data.objects.map((object: { uid: string }) => object.uid));
  for (const [source, edges] of Object.entries(data.connections)) {
    assert.ok(uids.has(source));
    for (const edge of edges as { destinationuid: string }[]) assert.ok(uids.has(edge.destinationuid));
  }
  const filters = data.objects.filter((object: { type: string }) => object.type === 'alfred.workflow.input.scriptfilter');
  assert.equal(filters.length, 5);
  for (const object of filters) {
    assert.equal(object.config.type, 0);
    assert.equal(object.config.scriptfile, '');
    assert.match(object.config.script, /^\/bin\/bash \.\/run\.sh favourite list --status (marked|listening|listened|replay|postponed)$/);
    assert.match(object.inboundconfig.externalid, /^favourite-progress-/);
    const edges = data.connections[object.uid];
    assert.deepEqual(edges.map((edge: { modifiers: number }) => edge.modifiers).sort(), [0, 524288]);
  }
  assert.equal(data.readme, await readFile(join(staging, 'README.md'), 'utf8'));
  const { environment } = await fixture(t);
  const result = await run([join(staging, 'run.sh'), 'favourite', 'list', '--status', 'marked'], {
    ...environment,
    PATH: '/usr/bin:/bin',
    KIKOERU_NODE_PATH: process.execPath,
    alfred_debug: '0',
  }, '/bin/bash');
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).items[0].arg, '1234567');
  assert.equal(result.stderr, '');
  const work = await run([join(staging, 'run.sh'), 'work', 'dlsite-id', 'https://example.com/work/1234567'], {
    PATH: '/usr/bin:/bin', KIKOERU_NODE_PATH: process.execPath,
  }, '/bin/bash');
  assert.equal(work.code, 0, work.stderr);
  assert.equal(work.stdout, '01234567\n');
});

test('launcher reports missing Node as Alfred feedback only for list commands', async () => {
  const environment = { KIKOERU_NODE_PATH: '/missing/node' };
  const list = await run(['workflow/run.sh', 'favourite', 'list', '--status', 'marked'], environment, '/bin/bash');
  assert.equal(list.code, 1);
  assert.equal(JSON.parse(list.stdout).items[0].valid, false);
  const work = await run(['workflow/run.sh', 'work', 'dlsite-id', '1234567'], environment, '/bin/bash');
  assert.equal(work.code, 1);
  assert.equal(work.stdout, '');
});
