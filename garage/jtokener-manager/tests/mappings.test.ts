import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { channelId, channelKey, loadMappings, mappingPath, parseChannelKey, saveMapping } from '../src/mappings.ts';
import { subtractDecimals, sumDecimals } from '../src/money.ts';

test('channel IDs survive renames and legacy mappings migrate without silently resolving conflicts', async () => {
  assert.equal(channelId('#9 To 文本模型'), '9');
  assert.equal(channelId('#0009 Renamed'), '9');
  assert.equal(channelId('#9007199254740993 Large'), '9007199254740993');
  assert.equal(channelKey('#9 To 文本模型'), channelKey('#9 New name'));
  for (const value of [null, '', '9 Name', 'Name #9', '#9abc', '#-9 Name']) assert.equal(channelId(value), null);
  const directory = await mkdtemp(join(tmpdir(), 'jt-id-mapping-'));
  const path = join(directory, 'mappings.json');
  try {
    await writeFile(path, JSON.stringify({ version: 1, mappings: [
      { channel: '#9 Old name', upstream: 'myu' }, { channel: '#9 New name', upstream: 'myu' },
    ] }));
    assert.deepEqual(await loadMappings(path), [{ channel: '#9', upstream: 'myu' }]);
    await saveMapping(path, '#9 Third name', 'me');
    assert.deepEqual(JSON.parse(await readFile(path, 'utf8')).mappings, [{ channel: '#9', upstream: 'me' }]);
    await saveMapping(path, '#9 Fourth name', 'unmapped');
    assert.deepEqual(await loadMappings(path), []);
    const conflicting = JSON.stringify({ version: 1, mappings: [
      { channel: '#9 Old name', upstream: 'myu' }, { channel: '#9 New name', upstream: 'me' },
    ] });
    await writeFile(path, conflicting);
    await assert.rejects(loadMappings(path), /Conflicting upstream mappings/);
    await assert.rejects(saveMapping(path, '#10 Other', 'me'), /Conflicting upstream mappings/);
    assert.equal(await readFile(path, 'utf8'), conflicting);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('mapping storage preserves exact names, missing/empty names, reassignment and removal across reloads', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-mapping-'));
  const path = join(directory, 'nested', 'mappings.json');
  try {
    assert.deepEqual(await loadMappings(path), []);
    for (const name of ['MYU "A" / 空 格', ' a ', '', null, '__proto__']) {
      assert.equal(parseChannelKey(channelKey(name)), name);
      await saveMapping(path, name, 'myu');
    }
    await saveMapping(path, ' a ', 'me');
    assert.equal((await loadMappings(path)).length, 5);
    assert.equal((await loadMappings(path)).find(row => row.channel === ' a ')!.upstream, 'me');
    await saveMapping(path, '', 'unmapped');
    assert.equal((await loadMappings(path)).length, 4);
    assert.ok((await loadMappings(path)).some(row => row.channel === null));
    assert.equal((await stat(path)).mode & 0o777, 0o600);
    const before = await readFile(path, 'utf8');
    await writeFile(path, '{broken');
    await assert.rejects(saveMapping(path, 'other', 'me'), /Invalid channel mapping/);
    assert.equal(await readFile(path, 'utf8'), '{broken');
    await writeFile(path, before);
    await saveMapping(path, 'new', 'me'); // Failed saves release the lock.
    for (const contents of ['null', '[]', '{}', '{"version":1,"mappings":[null]}',
      '{"version":1,"mappings":[{"channel":1,"upstream":"me"}]}',
      '{"version":1,"mappings":[{"channel":"a"}]}', '{"version":2,"mappings":[]}', '{"version":1,"mappings":[{"channel":"a","upstream":"jt"}]}',
      '{"version":1,"mappings":[{"channel":"a","upstream":"me"},{"channel":"a","upstream":"myu"}]}']) {
      await writeFile(path, contents);
      await assert.rejects(loadMappings(path), /Invalid channel mapping/);
    }
    await assert.rejects(saveMapping(undefined, 'a', 'me'), /Mapping file/);
    for (const value of ['__select__', 'plain name', '{}', '1']) assert.throws(() => parseChannelKey(value), /Select a JT channel/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('automatic storage separates databases and survives credential changes; explicit paths are deliberate overrides', () => {
  const url = 'postgresql://alice:secret@localhost/billing';
  const env = { alfred_workflow_data: '/tmp/jt-data' };
  const original = mappingPath(url, env);
  assert.equal(mappingPath('postgresql://bob:new@localhost:5432/billing', env), original);
  assert.notEqual(mappingPath('postgresql://alice:secret@localhost/other', env), original);
  assert.notEqual(mappingPath('postgresql://alice:secret@localhost:5433/billing', env), original);
  assert.equal(mappingPath(url, { JTM_MAPPING_FILE: '/tmp/shared.json' }), '/tmp/shared.json');
  assert.equal(mappingPath(url, { JTM_MAPPING_FILE: '/tmp/shared.json' }, '/tmp/override.json'), '/tmp/override.json');
  assert.throws(() => mappingPath(url, {}, 'relative.json'), /absolute/);
  assert.equal(mappingPath(url, {}), undefined);
});

test('revenue and cost arithmetic remains exact beyond floating point precision and supports negative reversals', () => {
  assert.equal(sumDecimals(['9999999999999999.995', '0.005']), '10000000000000000.000');
  assert.equal(subtractDecimals('2.705001', '3.266005'), '-0.561004');
  assert.equal(subtractDecimals('1.005000', '-0.500000'), '1.505000');
  assert.equal(sumDecimals(['-0.500', '0.50']), '0.000');
  assert.equal(sumDecimals([]), '0');
});
