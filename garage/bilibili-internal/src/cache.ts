import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { defaultPagination, listLiveFollowing, validatePagination } from './following.ts';
import { followingRoomSchema, type FollowingPagination } from './schemas.ts';

export const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export async function atomicWrite(path: string, contents: string | Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, contents, { mode: 0o600 });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function readCache<T>(path: string, schema: z.ZodType<T>): Promise<T | undefined> {
  try {
    const result = schema.safeParse(JSON.parse(await readFile(path, 'utf8')));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

/** 目录锁用于跨进程去重；过期锁可在进程异常退出后恢复。 */
export async function acquireLock(path: string, leaseMs: number): Promise<(() => Promise<void>) | undefined> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  try {
    await mkdir(path, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    try {
      if (Date.now() - (await stat(path)).mtimeMs <= leaseMs) return undefined;
      await rm(path, { recursive: true, force: true });
    } catch { return undefined; }
    return acquireLock(path, leaseMs);
  }
  return () => rm(path, { recursive: true, force: true });
}

const snapshotSchema = z.object({
  createdAt: z.int().nonnegative().meta({ description: '列表快照写入时间，毫秒时间戳。' }),
  rooms: z.array(followingRoomSchema).meta({ description: '当前账户指定页内正在直播的关注房间。' }),
}).meta({ title: 'FollowingSnapshot', description: '不含认证信息的短时列表缓存。' });

export function followingSnapshotPath(cacheDir: string, cookie: string, pagination: FollowingPagination = defaultPagination) {
  const { page, pageSize } = validatePagination(pagination);
  return join(cacheDir, 'following', hash(cookie.trim()), `page-${page}-size-${pageSize}.json`);
}

export async function cachedLiveFollowing(cookie: string, cacheDir: string, pagination: FollowingPagination = defaultPagination, request: typeof fetch = fetch) {
  if (!cookie.trim()) throw new Error('Bilibili cookies are missing. Run Update Auth Cookies first.');
  if (/[\r\n]/.test(cookie)) throw new Error('Invalid Bilibili cookies.');
  const path = followingSnapshotPath(cacheDir, cookie, pagination);
  const cached = await readCache(path, snapshotSchema);
  if (cached && Date.now() >= cached.createdAt && Date.now() - cached.createdAt < 60_000) return cached.rooms;
  const rooms = await listLiveFollowing(cookie, pagination, request);
  // Cache failure must not hide a successfully fetched list.
  await atomicWrite(path, JSON.stringify({ createdAt: Date.now(), rooms })).catch(() => {});
  return rooms;
}
