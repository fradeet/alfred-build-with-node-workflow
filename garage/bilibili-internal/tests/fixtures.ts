export const room = (roomid: number, live_status = 1) => ({
  roomid, uid: roomid, uname: '主播', title: '直播', live_status,
  face: 'https://example.com/avatar.jpg', record_num: 0, recent_record_id: '',
  is_attention: 1, clipnum: 0, fans_num: 0, area_name: '', area_value: '', tags: '',
  recent_record_id_v2: '', record_num_v2: 0, record_live_time: 0,
  area_name_v2: '主机游戏', room_news: '', switch: true,
  watch_icon: 'https://example.com/watch.png', text_small: '5.5万',
  room_cover: 'https://example.com/cover.jpg', parent_area_id: 6, area_id: 236,
});
export const page = (list: unknown[], totalPage = 1) => ({
  title: '哔哩哔哩直播 - 我的关注', pageSize: 9, totalPage, list,
  count: list.length, never_lived_count: 0, live_count: list.length, never_lived_faces: [],
});
export const body = <T>(data: T) => ({ code: 0, message: 'OK', ttl: 1, data });
export const response = (list: unknown[], totalPage = 1) => Response.json(body(page(list, totalPage)));

/** 为 CLI 集成测试生成真实格式的快照和会话缓存键，不访问外网。 */
export async function seedFollowingSnapshot(cacheDir: string, cookie: string, rooms: LiveRoom[], pagination: FollowingPagination = defaultPagination) {
  const snapshot = await cachedLiveFollowing(cookie, cacheDir, pagination, undefined, async () => Response.json(body({
    ...page(rooms), pageSize: pagination.pageSize,
  })));
  if (!snapshot.cacheKey) throw new Error('Unable to seed test snapshot.');
  return snapshot.cacheKey;
}

import { cachedLiveFollowing } from '../src/cache.ts';
import { defaultPagination } from '../src/following.ts';
import type { FollowingPagination, LiveRoom } from '../src/schemas.ts';

