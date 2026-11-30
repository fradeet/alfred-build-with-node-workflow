import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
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
  const { environment, directory, state } = await fixture(t);
  const staging = join(directory, 'standalone workflow');
  await mkdir(staging);
  for (const name of ['info.plist', 'cli.mjs', 'LICENSE', 'THIRD_PARTY_LICENSES.txt']) {
    await cp(join(source, name), join(staging, name));
  }
  const executable = join(staging, 'cli.mjs');
  const result = await run(['favourite', 'list', '--status', 'marked', '--output-format', 'alfred', '--order', 'updated_at', '--sort', 'desc'], {
    ...environment,
    PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
    alfred_debug: '0',
  }, executable);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).items[0].arg, '1234567');
  assert.equal(result.stderr, '');
  const selected = JSON.parse(result.stdout).items[0];
  const work = await run(['work', 'dlsite-id', 'https://example.com/work/1234567'], {
    PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
  }, executable);
  assert.equal(work.code, 0, work.stderr);
  assert.equal(work.stdout, '01234567\n');
  const scripts = data.objects.filter((object: { type: string }) => object.type === 'alfred.workflow.action.script');
  for (const object of scripts) {
    assert.equal(object.config.type, 8);
    assert.equal(object.config.scriptargtype, 1);
    const script = join(staging, object.config.scriptfile);
    const converted = await run(selected.mods.alt.arg, {
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
    }, script, directory);
    assert.equal(converted.code, 0, converted.stderr);
    assert.equal(converted.stdout, '01234567\n');
    const invalid = await run(['work', 'dlsite-id', 'invalid'], {}, script, directory);
    assert.equal(invalid.code, 1);
    assert.equal(invalid.stdout, '');
  }
  const browserArgs = data.objects.find((object: { uid: string }) => object.uid === '64F3763C-8A8D-4E1D-AD02-5706AEE9DB01');
  assert.equal(browserArgs.type, 'alfred.workflow.utility.json');
  const args = JSON.parse(browserArgs.config.json).alfredworkflow.arg.map((arg: string) =>
    arg === '{query}' ? 'https://example.com/work/1234567?from=browser#player' : arg);
  const browserWork = await run(args, {}, executable);
  assert.equal(browserWork.code, 0, browserWork.stderr);
  assert.equal(browserWork.stdout, '01234567\n');
  state.filters.length = 0;
  state.reviewQueries.length = 0;
  for (const object of filters) {
    const entry = await run(['-c', object.config.script], {
      ...environment,
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
      alfred_debug: '1',
    }, '/bin/bash', staging);
    assert.equal(entry.code, 0, entry.stderr);
    assert.equal(JSON.parse(entry.stdout).items[0].arg, '1234567');
    assert.match(entry.stderr, /\[HTTP\]/);
  }
  assert.deepEqual([...state.filters].sort(), ['listened', 'listening', 'marked', 'postponed', 'replay']);
  assert.ok(state.reviewQueries.every((query) => {
    const params = new URLSearchParams(query);
    return params.get('order') === 'updated_at' && params.get('sort') === 'desc';
  }));
});
