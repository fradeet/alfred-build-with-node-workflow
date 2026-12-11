import { z } from 'zod';
import { avatarId, avatarPath, cachedIcon, readAvatarJob, type AvatarResult, type AvatarRoom } from './avatars.ts';

const uidSchema = z.string().regex(/^[1-9]\d*$/).refine(value => Number.isSafeInteger(Number(value)))
  .meta({ description: '字符串形式的主播 UID，不包含头像 URL 哈希。' });

export const avatarStateSchema = z.object({
  listCacheKey: z.uuid().meta({ description: '当前头像加载轮次所属的列表快照。' }),
  pending: z.array(uidSchema).meta({ description: '尚未取得成功或明确失败结果的主播 UID。' }),
  failed: z.array(uidSchema).meta({ description: '本轮已失败的主播 UID，不再参与轮询。' }),
}).meta({ title: 'AvatarState', description: '经 Alfred 变量传递的头像加载状态；其余 UID 隐含为已完成。' });
export type AvatarState = z.infer<typeof avatarStateSchema>;

/** 格式、所属轮次、集合互斥和 UID 范围全部有效时，才接受前一轮变量。 */
export function parseAvatarState(value: string | undefined, listCacheKey: string, rooms: AvatarRoom[]): AvatarState | undefined {
  try {
    const parsed = avatarStateSchema.safeParse(JSON.parse(value ?? ''));
    if (!parsed.success || parsed.data.listCacheKey !== listCacheKey) return undefined;
    const all = new Set(rooms.map(avatarId));
    const ids = [...parsed.data.pending, ...parsed.data.failed];
    if (new Set(ids).size !== ids.length || ids.some(id => !all.has(id))) return undefined;
    return parsed.data;
  } catch { return undefined; }
}

export function initialAvatarState(
  rooms: AvatarRoom[], listCacheKey: string, result: AvatarResult, failed?: string[],
): AvatarState {
  const missing = [...new Set(rooms.map(avatarId))].filter(id => !result.icons.has(id));
  const failures = new Set(failed ?? (result.pending ? [] : missing));
  return {
    listCacheKey,
    pending: missing.filter(id => !failures.has(id)),
    failed: missing.filter(id => failures.has(id)),
  };
}

/** 已完成头像只推导路径，不访问文件或任务记录。 */
export function avatarResultFromState(rooms: AvatarRoom[], cacheDir: string, state: AvatarState): AvatarResult {
  const unavailable = new Set([...state.pending, ...state.failed]);
  return {
    pending: state.pending.length > 0,
    icons: new Map(rooms.map(avatarId).filter(id => !unavailable.has(id)).map(id => [id, avatarPath(cacheDir, id)])),
  };
}

/** 每轮只读取 pending 的记录；成功转换前做一次 stat，不重新调度或重置等待时间。 */
export async function advanceAvatarState(
  state: AvatarState, cacheDir: string,
  readers = { job: readAvatarJob, icon: cachedIcon },
): Promise<AvatarState> {
  const pending: string[] = [];
  const failed = [...state.failed];
  for (const id of state.pending) {
    const job = await readers.job(cacheDir, id);
    if (job?.state === 'failed') failed.push(id);
    else if (job?.state !== 'complete' || !await readers.icon(cacheDir, id)) pending.push(id);
  }
  return { listCacheKey: state.listCacheKey, pending, failed };
}
