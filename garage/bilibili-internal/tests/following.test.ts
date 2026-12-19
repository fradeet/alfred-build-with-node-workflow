import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { defaultPagination, listLiveFollowing } from '../src/following.ts';
import { responseSchema } from '../src/schemas.ts';

import { room, page, body, response } from './fixtures.ts';

test('Cookie-only authentication requests only the first page, deduplicates and filters live rooms', async () => {
  let calls = 0;
  const request: typeof fetch = async (input, init) => {
    calls++;
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://api.live.bilibili.com');
    assert.equal(url.searchParams.get('page'), '1');
    assert.equal(url.searchParams.get('page_size'), '9');
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('Cookie'), 'sample=value');
    assert.equal(headers.get('Authorization'), null);
    assert.equal(headers.get('Origin'), null);
    assert.equal(headers.get('Referer'), null);
    assert.equal(headers.get('User-Agent'), 'bilibili-internal/0.1.0 (Alfred Workflow; fradeet)');
    assert.equal(init?.redirect, 'error');
    assert.ok(init?.signal);
    return response([room(1), room(2, 0), room(1), room(3), room(4, 2)], 31);
  };
  assert.deepEqual((await listLiveFollowing('sample=value', defaultPagination, request)).map(r => r.roomid), [1, 3]);
  assert.equal(calls, 1);
});

test('explicit page and page size are forwarded in a single request', async () => {
  let calls = 0;
  const rooms = await listLiveFollowing('sample=value', { page: 3, pageSize: 20 }, async input => {
    calls++;
    const url = new URL(String(input));
    assert.equal(url.searchParams.get('page'), '3');
    assert.equal(url.searchParams.get('page_size'), '20');
    return response([room(3), room(4, 0)], 31);
  });
  assert.equal(calls, 1);
  assert.deepEqual(rooms.map(room => room.roomid), [3]);
  for (const pagination of [{ page: 0, pageSize: 9 }, { page: 1, pageSize: 0 }, { page: 1.5, pageSize: 9 }]) {
    await assert.rejects(listLiveFollowing('sample=value', pagination), /pagination parameters/);
  }
});

test('empty list is successful; invalid auth, HTTP errors and malformed responses fail', async () => {
  assert.deepEqual(await listLiveFollowing('sample=value', defaultPagination, async () => response([], 0)), []);
  await assert.rejects(listLiveFollowing(''), /cookies are missing/);
  await assert.rejects(listLiveFollowing('sample=value\r\nOther: header'), /Invalid Bilibili cookies/);
  await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => Response.json({ code: -101 })), /API error \(-101\)/);
  await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => new Response('', { status: 403 })), /HTTP error \(403\)/);
  await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => response([{ roomid: 1 }])), /Invalid Bilibili room/);
  await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => response([], -1)), /pagination/);
});

test('response validation rejects invalid types and unsafe IDs while allowing extra API fields', async () => {
  const validRoom = { ...room(1), uid: 3546687211572101, extra_room_field: true };
  const rooms = await listLiveFollowing('sample=value', defaultPagination, async () => Response.json({
    ...body({ ...page([validRoom]), extra_data_field: true }), extra_response_field: true,
  }));
  assert.deepEqual(rooms, [{ ...room(1), uid: validRoom.uid }]);
  for (const value of [null, {}, { code: '0' }, { code: 0.5 }]) {
    await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => Response.json(value)), /Invalid Bilibili response/);
  }
  for (const data of [undefined, { totalPage: '1', list: [] }, { totalPage: -1, list: [] }, { totalPage: 1, list: null }]) {
    await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => Response.json(body(data))), /pagination/);
  }
  for (const invalid of [
    { ...room(1), roomid: 0 }, { ...room(1), uid: Number.MAX_SAFE_INTEGER + 1 },
    { ...room(1), live_status: '1' }, { ...room(1), title: null },
    { ...room(1), area_name_v2: null },
  ]) {
    await assert.rejects(listLiveFollowing('sample=value', defaultPagination, async () => response([invalid])), /Invalid Bilibili room/);
  }
});

test('full response schema models statistics, room metadata and error responses', () => {
  const success = body(page([room(1)]));
  assert.deepEqual(responseSchema.parse(success), success);
  assert.deepEqual(responseSchema.parse({ code: -101, message: 'Not logged in', data: null }), {
    code: -101, message: 'Not logged in', data: null,
  });
  for (const data of [
    { ...success.data, live_count: '1' },
    { ...success.data, never_lived_count: -1 },
    { ...success.data, pageSize: 0 },
    { ...success.data, never_lived_faces: null },
    { ...success.data, list: [{ ...room(1), switch: 1 }] },
    { ...success.data, list: [{ ...room(1), record_num_v2: -1 }] },
  ]) {
    assert.equal(responseSchema.safeParse(body(data)).success, false);
  }
  assert.equal(responseSchema.safeParse({ ...success, ttl: '1' }).success, false);
  assert.equal(responseSchema.safeParse({ ...success, message: null }).success, false);
});

test('built CLI help, parsing and missing authentication contracts', () => {
  const invoke = (...args: string[]) => spawnSync(fileURLToPath(new URL('../workflow/cli', import.meta.url)), args, {
    encoding: 'utf8', env: { PATH: process.env.PATH, BI_BILIBILI_COOKIES: '' },
  });
  for (const args of [['--help'], ['following', '--help'], ['following', 'live', '--help'], ['avatar', '--help'], ['avatar', 'download', '--help'], ['avatar', 'dispatch', '--help'], ['avatar', 'download-batch', '--help']]) {
    const result = invoke(...args);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage:/);
  }
  for (const args of [
    ['following', 'live', '--output-format', 'alfred'],
    ['following', 'live', '--output-format=alfred'],
    ['following', 'live', '--unknown', '--output-format', 'alfred'],
    ['following', 'live', 'extra', '--output-format', 'alfred'],
    ['following', 'live', '--page', '0', '--output-format', 'alfred'],
    ['following', 'live', '--page-size', '1.5', '--output-format', 'alfred'],
  ]) {
    const result = invoke(...args);
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stdout).items[0].valid, false);
  }
  for (const args of [
    [], ['unknown'], ['following', 'live', '--output-format', 'bad'],
    ['following', 'live', '--output-format'], ['following', 'live'],
    ['avatar', 'download', '../invalid', '--cache-dir', '/tmp'],
    ['avatar', 'download', `1-${'a'.repeat(64)}`],
    ['avatar', 'download', '--cache-dir', '/tmp'],
    ['avatar', 'dispatch', '../invalid', '--cache-dir', '/tmp'],
    ['avatar', 'dispatch', 'a'.repeat(64)],
    ['avatar', 'download-batch', '../invalid', '--cache-dir', '/tmp'],
    ['avatar', 'download-batch', 'a'.repeat(64)],
    ['following', 'live', '--page', '-1'],
    ['following', 'live', '--page-size', '0'],
    ['following', 'live', '--page', '9007199254740992'],
    ['following', 'live', '--page-size'],
  ]) {
    const result = invoke(...args);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
  }
});
