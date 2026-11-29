import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { run, root, fixture } from './helpers.ts';

test('build preserves the Alfred plist and runtime works outside the repository', async (t) => {
  const source = join(root, 'workflow');
  const plistPath = join(source, 'info.plist');
  const before = await readFile(plistPath);
  const beforeStat = await stat(plistPath);
  const built = await run(['scripts/build.ts']);
  assert.equal(built.code, 0, built.stderr);
  assert.deepEqual(await readFile(plistPath), before);
  assert.equal((await stat(plistPath)).mtimeMs, beforeStat.mtimeMs);
  const plist = await run(['-convert', 'json', '-o', '-', plistPath], {}, '/usr/bin/plutil');
  assert.equal(plist.code, 0, plist.stderr);
  const data = JSON.parse(plist.stdout);
  assert.equal(data.bundleid, 'top.fradeet.kikoeru');
  const uids = new Set(data.objects.map((object: { uid: string }) => object.uid));
  for (const [source, edges] of Object.entries(data.connections)) {
    assert.ok(uids.has(source));
    for (const edge of edges as { destinationuid: string }[]) assert.ok(uids.has(edge.destinationuid));
  }
  const filters = data.objects.filter((object: { type: string }) => object.type === 'alfred.workflow.input.scriptfilter');
  for (const object of filters) {
    if (object.config.scriptfile) assert.ok((await stat(join(source, object.config.scriptfile))).isFile());
  }
  const { environment, directory } = await fixture(t);
  const staging = join(directory, 'standalone workflow');
  await mkdir(staging);
  for (const name of ['info.plist', 'run.sh', 'cli.mjs', 'LICENSE', 'THIRD_PARTY_LICENSES.txt']) {
    await cp(join(source, name), join(staging, name));
  }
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
