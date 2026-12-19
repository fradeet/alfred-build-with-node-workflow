import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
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
}).meta({ title: 'FollowingSnapshot', description: '由本次加载的随机缓存键引用，不按时间决定是否复用。' });

const cacheKeySchema = z.uuid().meta({ description: '随机生成的列表快照标识，只在 CLI 与 Alfred 之间传递。' });

export function followingSnapshotPath(cacheDir: string, cookie: string, cacheKey: string, pagination: FollowingPagination = defaultPagination) {
  const { page, pageSize } = validatePagination(pagination);
  return join(cacheDir, 'following', hash(cookie.trim()), `page-${page}-size-${pageSize}`, `${cacheKeySchema.parse(cacheKey)}.json`);
}

/** 仅回收磁盘空间：新建快照时最多每小时清理一次同目录中超过一天的快照。 */
async function pruneSnapshots(directory: string): Promise<void> {
  const marker = join(directory, '.cleanup');
  try { if (Date.now() - (await stat(marker)).mtimeMs < 3_600_000) return; }
  catch { /* No previous cleanup. */ }
  const cutoff = Date.now() - 86_400_000;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json') || !cacheKeySchema.safeParse(entry.name.slice(0, -5)).success) continue;
    const path = join(directory, entry.name);
    if ((await stat(path)).mtimeMs < cutoff) await rm(path, { force: true });
  }
  await atomicWrite(marker, '');
}

export async function cachedLiveFollowing(
  cookie: string, cacheDir: string, pagination: FollowingPagination = defaultPagination,
  cacheKey?: string, request: typeof fetch = fetch,
): Promise<{ rooms: z.infer<typeof followingRoomSchema>[]; cacheKey?: string }> {
  if (!cookie.trim()) throw new Error('Bilibili cookies are missing. Run Update Auth Cookies first.');
  if (/[\r\n]/.test(cookie)) throw new Error('Invalid Bilibili cookies.');
  validatePagination(pagination);
  const key = cacheKeySchema.safeParse(cacheKey);
  if (key.success) {
    const cached = await readCache(followingSnapshotPath(cacheDir, cookie, key.data, pagination), snapshotSchema);
    if (cached) return { rooms: cached.rooms, cacheKey: key.data };
  }
  const rooms = await listLiveFollowing(cookie, pagination, request);
  const nextKey = randomUUID();
  const path = followingSnapshotPath(cacheDir, cookie, nextKey, pagination);
  try { await atomicWrite(path, JSON.stringify({ createdAt: Date.now(), rooms })); }
  catch { return { rooms }; } // Do not hide the list or return an unusable key on write failure.
  await pruneSnapshots(dirname(path)).catch(() => {});
  return { rooms, cacheKey: nextKey };
}
