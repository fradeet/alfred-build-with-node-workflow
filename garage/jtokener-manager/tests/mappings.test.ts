import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { channelId, channelKey, normalizeMappings, parseChannelMappings } from '../src/mappings.ts';
import { loadChannelMappings } from '../src/config.ts';
import { subtractDecimals, sumDecimals } from '../src/money.ts';

test('channel identities survive renames and retain precision for large IDs', () => {
  assert.equal(channelId('#9 To 文本模型'), '9');
  assert.equal(channelId('#0009 Renamed'), '9');
  assert.equal(channelId('#9007199254740993 Large'), '9007199254740993');
  assert.equal(channelKey('#9 To 文本模型'), channelKey('#9 New name'));
  for (const value of [null, '', '9 Name', 'Name #9', '#9abc', '#-9 Name']) assert.equal(channelId(value), null);
  assert.deepEqual(normalizeMappings([{ channel: '#9 Old', upstream: 'myu' }, { channel: '#9 New', upstream: 'myu' }]), [{ channel: '#9', upstream: 'myu' }]);
  assert.throws(() => normalizeMappings([{ channel: '#9 Old', upstream: 'myu' }, { channel: '#9 New', upstream: 'me' }]), /Conflicting upstream mappings/);
});

test('multiline configuration accepts LF, CRLF, blanks, optional #, empty upstreams and duplicate IDs within an upstream', () => {
  const expected = [{ channel: '#9', upstream: 'myu' }, { channel: '#12', upstream: 'myu' }, { channel: '#3', upstream: 'me' }, { channel: '#9007199254740993', upstream: 'tyy' }];
  const expression = '\n  MYU = 009, #12, #0009\n\nme=3\ntyy=#9007199254740993\n';
  for (const ending of ['\n', '\r\n', '\r']) assert.deepEqual(parseChannelMappings(expression.replaceAll('\n', ending)), expected);
  assert.deepEqual(parseChannelMappings('myu=\nme =\ntyy='), []);
  assert.deepEqual(parseChannelMappings('  \n\r\n'), []);
  assert.deepEqual(parseChannelMappings(), []);
});

test('invalid mappings identify line numbers; conflicting normalized IDs never silently overwrite', () => {
  for (const line of ['other=9', 'myu:9', 'myu=9;', 'myu=9,', 'myu=,9', 'myu=9,,12', 'myu=-9', 'myu=1.2', 'myu=9-12', 'myu=9 # comment', '# comment', 'myu=9;me=3', 'myu=9 Name', 'myu=9=12']) {
    assert.throws(() => parseChannelMappings(`\n${line}`), /Channel mappings line 2:/);
  }
  assert.throws(() => parseChannelMappings('myu=9\nMYU=12'), /line 2: Each upstream/);
  assert.throws(() => parseChannelMappings('myu=\nmyu=9'), /line 2: Each upstream/);
  assert.throws(() => parseChannelMappings('myu=0009\n\nme=#9'), /line 3: Channel #9 is already assigned to MYU on line 1/);
});

test('explicit CLI mappings override runtime and env-file settings including an explicitly empty override', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'jt-static-config-'));
  const file = join(directory, '.env');
  try {
    await writeFile(file, 'JTM_CHANNEL_MAPPINGS="myu=9,12\nme=3"\n');
    assert.deepEqual(loadChannelMappings(file, undefined, {}), parseChannelMappings('myu=9,12\nme=3'));
    assert.deepEqual(loadChannelMappings(file, undefined, { JTM_CHANNEL_MAPPINGS: 'tyy=15' }), parseChannelMappings('tyy=15'));
    assert.deepEqual(loadChannelMappings(file, 'me=3', { JTM_CHANNEL_MAPPINGS: 'tyy=15' }), parseChannelMappings('me=3'));
    assert.deepEqual(loadChannelMappings(file, '', { JTM_CHANNEL_MAPPINGS: 'tyy=15' }), []);
    assert.deepEqual(loadChannelMappings(undefined, undefined, { JTM_MAPPING_FILE: '/missing/legacy.json', alfred_workflow_data: '/missing' }), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('revenue and cost arithmetic remains exact beyond floating point precision and supports negative reversals', () => {
  assert.equal(sumDecimals(['9999999999999999.995', '0.005']), '10000000000000000.000');
  assert.equal(subtractDecimals('2.705001', '3.266005'), '-0.561004');
  assert.equal(subtractDecimals('1.005000', '-0.500000'), '1.505000');
  assert.equal(sumDecimals(['-0.500', '0.50']), '0.000');
  assert.equal(sumDecimals([]), '0');
});

test('XH is a static upstream and participates in cross-upstream conflict validation', () => {
  assert.deepEqual(parseChannelMappings('myu=9\nxh=#088'), [{ channel:'#9', upstream:'myu' }, { channel:'#88', upstream:'xh' }]);
  assert.throws(()=>parseChannelMappings('xh=88\ntyy=#088'), /line 2: Channel #88 is already assigned to XH/);
});
