import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { acquireLock, atomicWrite, readCache } from './cache.ts';
import { httpGet } from './http.ts';
import type { LiveRoom } from './schemas.ts';

const maxBytes = 2 * 1024 * 1024;
const jobLeaseMs = 120_000;
const failureCooldownMs = 300_000;
export const avatarIdPattern = /^[1-9]\d*$/;

const jobSchema = z.object({
  uid: z.int().positive().meta({ description: '主播 UID，直接作为头像及任务标识。' }),
  url: z.url().refine(value => {
    const url = URL.parse(value);
    return !!url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  }).meta({ description: '公开头像地址，不含认证信息。' }),
  state: z.enum(['queued', 'downloading', 'complete', 'failed']).meta({ description: '头像任务当前状态。' }),
  updatedAt: z.int().nonnegative().meta({ description: '最近一次状态写入时间，毫秒时间戳。' }),
}).meta({ title: 'AvatarJob', description: '跨进程共享的头像下载状态，不保存 Cookie。' });
type AvatarJob = z.infer<typeof jobSchema>;
export type AvatarRoom = Pick<LiveRoom, 'uid' | 'face'>;

export const avatarId = (room: AvatarRoom) => String(room.uid);
const jobPath = (cacheDir: string, id: string) => join(cacheDir, 'avatars', 'jobs', `${id}.json`);
export const avatarPath = (cacheDir: string, id: string) => join(cacheDir, 'avatars', 'images', `${id}.image`);

/** 仅检查普通文件、非空和大小，不读取图片内容，也不比较头像 URL。 */
export async function cachedIcon(cacheDir: string, id: string): Promise<string | undefined> {
  const path = avatarPath(cacheDir, id);
  try {
    const info = await stat(path);
    return info.isFile() && info.size > 0 && info.size <= maxBytes ? path : undefined;
  }
  catch { return undefined; }
}

export function readAvatarJob(cacheDir: string, id: string) {
  return readCache(jobPath(cacheDir, id), jobSchema).then(job => job && String(job.uid) === id ? job : undefined);
}

async function fetchImage(url: URL, request: typeof fetch): Promise<Uint8Array> {
  const response = await httpGet(url, { signal: AbortSignal.timeout(10_000) }, request);
  const length = Number(response.headers.get('content-length'));
  if (!response.ok || !response.body || length > maxBytes) {
    await response.body?.cancel();
    throw new Error('Avatar response rejected.');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) throw new Error('Avatar exceeds size limit.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks, size);
  if (!size) throw new Error('Avatar response is empty.');
  return bytes;
}

/** pueue 与同步路径共用的下载入口；重复任务竞争同一把下载锁。 */
export async function downloadAvatar(id: string, cacheDir: string, request: typeof fetch = fetch): Promise<boolean> {
  if (!avatarIdPattern.test(id)) return false;
  if (await cachedIcon(cacheDir, id)) return true;
  const job = await readCache(jobPath(cacheDir, id), jobSchema);
  if (!job || avatarId({ uid: job.uid, face: job.url }) !== id) return false;
  const release = await acquireLock(join(cacheDir, 'avatars', 'jobs', `${id}.download.lock`), 60_000);
  if (!release) {
    // Another worker already owns this download; wait instead of fetching it twice.
    const deadline = Date.now() + 22_000;
    while (Date.now() < deadline) {
      if (await cachedIcon(cacheDir, id)) return true;
      const current = await readCache(jobPath(cacheDir, id), jobSchema);
      if (!current || current.state === 'failed') return false;
      await delay(100);
    }
    return false;
  }
  const save = (state: AvatarJob['state']) => atomicWrite(jobPath(cacheDir, id), JSON.stringify({
    ...job, state, updatedAt: Date.now(),
  }));
  try {
    if (await cachedIcon(cacheDir, id)) return true;
    await save('downloading');
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const image = await fetchImage(new URL(job.url), request);
        await atomicWrite(avatarPath(cacheDir, id), image);
        await save('complete');
        return true;
      } catch { /* Public GET is safe to retry once; never log response bodies. */ }
    }
    await save('failed');
    return false;
  } finally { await release(); }
}

async function concurrent<T>(items: T[], action: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, async () => {
    while (next < items.length) await action(items[next++]!);
  }));
}

export interface AvatarResult {
  icons: Map<string, string>;
  pending: boolean;
}

/** 仅检查本地缓存及任务记录；轮询时不启动 pueue，也不重发未过期任务。 */
export async function inspectAvatars(rooms: AvatarRoom[], cacheDir: string): Promise<AvatarResult & { unscheduled: AvatarRoom[]; failed: string[] }> {
  const icons = new Map<string, string>();
  const unscheduled: AvatarRoom[] = [];
  const failed: string[] = [];
  let pending = false;
  for (const room of new Map(rooms.map(room => [avatarId(room), room])).values()) {
    const id = avatarId(room);
    const icon = await cachedIcon(cacheDir, id);
    if (icon) { icons.set(id, icon); continue; }
    if (!jobSchema.safeParse({ uid: room.uid, url: room.face, state: 'queued', updatedAt: Date.now() }).success) { failed.push(id); continue; }
    const job = await readAvatarJob(cacheDir, id);
    const age = job ? Date.now() - job.updatedAt : Infinity;
    if (job?.state === 'failed' && age >= 0 && age < failureCooldownMs) { failed.push(id); continue; }
    pending = true;
    if (!job || !['queued', 'downloading'].includes(job.state) || age < 0 || age >= jobLeaseMs) unscheduled.push(room);
  }
  return { icons, pending, unscheduled, failed };
}

/** 标记待提交批次中的头像；任务记录用于轮询去重，具体入队由批次调度器完成。 */
export async function stageAvatarJobs(rooms: AvatarRoom[], cacheDir: string): Promise<AvatarRoom[]> {
  const staged: AvatarRoom[] = [];
  await concurrent([...new Map(rooms.map(room => [avatarId(room), room])).values()], async room => {
    const id = avatarId(room);
    const release = await acquireLock(join(cacheDir, 'avatars', 'jobs', `${id}.schedule.lock`), 30_000);
    if (!release) return;
    try {
      const state = await inspectAvatars([room], cacheDir);
      if (!state.unscheduled.length) return;
      await atomicWrite(jobPath(cacheDir, id), JSON.stringify({ uid: room.uid, url: room.face, state: 'queued', updatedAt: Date.now() }));
      staged.push(room);
    } finally { await release(); }
  });
  return staged;
}

/** 批次任务与同步回退共用同一个 Node.js 进程内的 3 路下载池，不再逐张入队。 */
export async function prepareAvatars(
  rooms: AvatarRoom[], cacheDir: string, request: typeof fetch = fetch,
): Promise<AvatarResult> {
  const unique = [...new Map(rooms.map(room => [avatarId(room), room])).values()];
  const pending = new Set<string>();
  const icons = new Map<string, string>();
  const missing: AvatarRoom[] = [];
  for (const room of unique) {
    const id = avatarId(room);
    const icon = await cachedIcon(cacheDir, id);
    if (icon) icons.set(id, icon);
    else missing.push(room);
  }
  await concurrent(missing, async room => {
    const id = avatarId(room);
    try {
      const release = await acquireLock(join(cacheDir, 'avatars', 'jobs', `${id}.schedule.lock`), 30_000);
      if (!release) { pending.add(id); return; }
      try {
        if (await cachedIcon(cacheDir, id)) return;
        const existing = await readCache(jobPath(cacheDir, id), jobSchema);
        const age = existing ? Date.now() - existing.updatedAt : Infinity;
        if (existing?.state === 'failed' && age >= 0 && age < failureCooldownMs) return;
        const candidate = jobSchema.safeParse({ uid: room.uid, url: room.face, state: 'queued', updatedAt: Date.now() });
        if (!candidate.success) return;
        // Do not overwrite a running worker's state during synchronous fallback.
        if (!existing || !['queued', 'downloading'].includes(existing.state) || age >= jobLeaseMs || age < 0) {
          await atomicWrite(jobPath(cacheDir, id), JSON.stringify(candidate.data));
        }
        await downloadAvatar(id, cacheDir, request);
      } finally { await release(); }
    } catch { /* Auxiliary assets must not prevent opening live rooms. */ }
  });
  // Other processes may already own a download; reuse their files rather than duplicate it.
  await concurrent([...pending], async id => { await downloadAvatar(id, cacheDir, request).catch(() => false); });
  for (const room of missing) {
    const id = avatarId(room);
    const icon = await cachedIcon(cacheDir, id);
    if (icon) icons.set(id, icon);
  }
  return { icons, pending: false };
}
