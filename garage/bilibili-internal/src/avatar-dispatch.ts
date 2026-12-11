import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { z } from 'zod';
import { acquireLock, atomicWrite, hash, readCache } from './cache.ts';
import { avatarId, inspectAvatars, prepareAvatars, stageAvatarJobs, type AvatarResult, type AvatarRoom } from './avatars.ts';
import { pueueQueue, queueEnvironment, type AvatarQueue } from './pueue.ts';
import { advanceAvatarState, avatarResultFromState, initialAvatarState, parseAvatarState, type AvatarState } from './avatar-state.ts';

export const batchIdPattern = /^[a-f0-9]{64}$/;
const batchSchema = z.array(z.object({
  uid: z.int().positive().meta({ description: '主播用户 ID。' }),
  face: z.string().meta({ description: '公开头像地址。' }),
})).meta({ title: 'AvatarDispatchBatch', description: '交给独立进程提交的头像任务，不含登录态。' });
const batchPath = (cacheDir: string, id: string) => join(cacheDir, 'avatars', 'dispatch', `${id}.json`);
const lockPath = (cacheDir: string) => join(cacheDir, 'avatars', 'dispatch.lock');

/** 只等待子进程启动；忽略标准流并 unref，避免 Alfred 等待后台进程结束。 */
async function launch(id: string, cacheDir: string, cliPath: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [cliPath, 'avatar', 'dispatch', id, '--cache-dir', cacheDir], {
      detached: true, stdio: 'ignore', env: queueEnvironment(),
    });
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
}

export interface AvatarDisplayPlan {
  avatars: AvatarResult;
  avatarState?: AvatarState;
  afterOutput?: () => Promise<void>;
}

/** 前台检查本地状态并准备批次；提交任务在输出 JSON 后启动。 */
export async function planAvatarDisplay(
  rooms: AvatarRoom[], cacheDir: string, cliPath: string, queue: AvatarQueue = pueueQueue(cliPath),
  context?: { cacheKey: string; serializedState?: string; continuing: boolean },
): Promise<AvatarDisplayPlan> {
  if (context) {
    const previous = parseAvatarState(context.serializedState, context.cacheKey, rooms);
    if (previous) {
      const avatarState = await advanceAvatarState(previous, cacheDir);
      return { avatarState, avatars: avatarResultFromState(rooms, cacheDir, avatarState) };
    }
  }
  const state = await inspectAvatars(rooms, cacheDir);
  const base: AvatarDisplayPlan = {
    avatars: state,
    ...(context ? { avatarState: initialAvatarState(rooms, context.cacheKey, state, state.failed) } : {}),
  };
  // Invalid continuation variables rebuild the view, not the batch or its polling deadline.
  if (context?.continuing || !state.unscheduled.length) return base;
  let release: (() => Promise<void>) | undefined;
  try {
    release = await acquireLock(lockPath(cacheDir), 120_000);
    if (!release) return base;
    if (!await queue.available().catch(() => false)) {
      await release();
      release = undefined;
      const avatars = await prepareAvatars(rooms, cacheDir);
      return {
        avatars,
        ...(context ? { avatarState: initialAvatarState(rooms, context.cacheKey, avatars) } : {}),
      };
    }
    const id = hash(state.unscheduled.map(avatarId).sort().join('\n'));
    // Only public avatar fields cross the process boundary, never full room or auth data.
    await atomicWrite(batchPath(cacheDir, id), JSON.stringify(state.unscheduled.map(({ uid, face }) => ({ uid, face }))));
    return {
      ...base,
      afterOutput: async () => {
        try { await launch(id, cacheDir, cliPath); }
        catch {
          await rm(batchPath(cacheDir, id), { force: true }).catch(() => {});
          await release?.().catch(() => {});
          console.error('Unable to start avatar dispatcher; this round will stop at its polling deadline.');
        }
      },
    };
  } catch {
    await release?.().catch(() => {});
    return context ? base : { avatars: { icons: state.icons, pending: false } };
  }
}

/** 独立后台进程只提交一个批量任务；入队成功后保留批次文件供队列稍后读取。 */
export async function dispatchAvatars(
  id: string, cacheDir: string, cliPath: string, queue: AvatarQueue = pueueQueue(cliPath), request: typeof fetch = fetch,
): Promise<void> {
  if (!batchIdPattern.test(id)) throw new Error('Invalid avatar batch ID.');
  let submitted = false;
  try {
    const rooms = await readCache(batchPath(cacheDir, id), batchSchema);
    if (!rooms) return;
    const staged = await stageAvatarJobs(rooms, cacheDir);
    if (!staged.length) return;
    await atomicWrite(batchPath(cacheDir, id), JSON.stringify(staged));
    submitted = await queue.add(id, cacheDir).catch(() => false);
    if (!submitted) await downloadAvatarBatch(id, cacheDir, request);
  } finally {
    if (!submitted) await rm(batchPath(cacheDir, id), { force: true });
    await rm(lockPath(cacheDir), { recursive: true, force: true });
  }
}

/** 一个 pueue 任务只启动一个 Node.js 下载进程；每张图片落盘后即可被 rerun 展示。 */
export async function downloadAvatarBatch(id: string, cacheDir: string, request: typeof fetch = fetch) {
  if (!batchIdPattern.test(id)) throw new Error('Invalid avatar batch ID.');
  const rooms = await readCache(batchPath(cacheDir, id), batchSchema);
  if (!rooms) throw new Error('Avatar batch is missing or invalid.');
  try {
    const result = await prepareAvatars(rooms, cacheDir, request);
    return { downloaded: result.icons.size, total: new Set(rooms.map(avatarId)).size };
  } finally { await rm(batchPath(cacheDir, id), { force: true }); }
}
