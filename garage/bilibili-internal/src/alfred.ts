import type { ScriptFilter } from 'alfred-types';
import { avatarId, type AvatarResult } from './avatars.ts';
import type { LiveRoom } from './schemas.ts';

export function liveFollowingFeedback(rooms: LiveRoom[], avatars: AvatarResult, pollStartedAt?: string): ScriptFilter {
  const now = Date.now();
  const value = Number(pollStartedAt);
  const startedAt = Number.isSafeInteger(value) && value > 0 && value <= now ? value : now;
  const rerun = avatars.pending && now - startedAt < 30_000;
  return {
    skipknowledge: true,
    cache: { seconds: !avatars.pending && rooms.every(room => avatars.icons.has(avatarId(room))) ? 60 : 0 },
    variables: { BI_AVATAR_POLL_STARTED_AT: avatars.pending ? String(startedAt) : '' },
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
    }) : [{ title: 'No followed streamers are live', valid: false }],
  };
}
