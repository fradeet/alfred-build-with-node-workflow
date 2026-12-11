import type { ScriptFilter } from 'alfred-types';
import { avatarId, type AvatarResult } from './avatars.ts';
import type { LiveRoom } from './schemas.ts';
import type { AvatarState } from './avatar-state.ts';

export function liveFollowingFeedback(rooms: LiveRoom[], avatars: AvatarResult, pollStartedAt?: string, cacheKey?: string, avatarState?: AvatarState): ScriptFilter {
  const now = Date.now();
  const value = Number(pollStartedAt);
  const startedAt = Number.isSafeInteger(value) && value > 0 && value <= now ? value : now;
  const rerun = !!cacheKey && avatars.pending && now - startedAt < 30_000;
  return {
    cache: { seconds: !avatars.pending && rooms.every(room => avatars.icons.has(avatarId(room))) ? 60 : 0 },
    variables: {
      BI_LIST_CACHE_KEY: cacheKey ?? '',
      BI_AVATAR_STATE: avatarState ? JSON.stringify(avatarState) : '',
      BI_AVATAR_POLL_STARTED_AT: cacheKey && avatars.pending ? String(startedAt) : '',
    },
    ...(rerun ? { rerun: 0.5 } : {}),
    items: rooms.length ? rooms.map(room => {
      const icon = avatars.icons.get(avatarId(room));
      return {
        uid: String(room.roomid), title: room.uname,
        subtitle: [room.area_name_v2, room.title].filter(Boolean).join(' · '),
        arg: `https://live.bilibili.com/${room.roomid}`,
        match: [room.uname, room.title, room.area_name_v2].filter(Boolean).join(' '),
        ...(icon ? { icon: { path: icon } } : {}),
      };
    }) : [{ title: 'No live followed streamers on this page', valid: false }],
  };
}
