import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { z } from 'zod';
import { acquireLock, atomicWrite, hash, readCache } from './cache.ts';
import { avatarId, inspectAvatars, prepareAvatars, type AvatarResult, type AvatarRoom } from './avatars.ts';
import { pueueQueue, queueEnvironment, type AvatarQueue } from './pueue.ts';

export const batchIdPattern = /^[a-f0-9]{64}$/;
const batchSchema = z.array(z.object({
  uid: z.int().positive().meta({ description: '主播用户 ID。' }),
  face: z.string().meta({ description: '公开头像地址。' }),
})).meta({ title: 'AvatarDispatchBatch', description: '交给独立进程提交的头像任务，不含登录态。' });
const batchPath = (cacheDir: string, id: string) => join(cacheDir, 'avatars', 'dispatch', `${id}.json`);
const lockPath = (cacheDir: string) => join(cacheDir, 'avatars', 'dispatch.lock');
const synchronousQueue: AvatarQueue = { available: async () => false, add: async () => false };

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
  afterOutput?: () => Promise<void>;
}

/** 前台检查本地状态并准备批次；提交任务在输出 JSON 后启动。 */
export async function planAvatarDisplay(
  rooms: AvatarRoom[], cacheDir: string, cliPath: string, queue: AvatarQueue = pueueQueue(cliPath),
): Promise<AvatarDisplayPlan> {
  const state = await inspectAvatars(rooms, cacheDir);
  if (!state.unscheduled.length) return { avatars: state };
  let release: (() => Promise<void>) | undefined;
  try {
    release = await acquireLock(lockPath(cacheDir), 120_000);
    if (!release) return { avatars: state };
    if (!await queue.available().catch(() => false)) {
      await release();
      release = undefined;
      return { avatars: await prepareAvatars(rooms, cacheDir, synchronousQueue) };
    }
    const id = hash(state.unscheduled.map(avatarId).sort().join('\n'));
    // Only public avatar fields cross the process boundary, never full room or auth data.
    await atomicWrite(batchPath(cacheDir, id), JSON.stringify(state.unscheduled.map(({ uid, face }) => ({ uid, face }))));
    return {
      avatars: state,
      afterOutput: async () => {
        try { await launch(id, cacheDir, cliPath); }
        catch {
          await rm(batchPath(cacheDir, id), { force: true }).catch(() => {});
          await release?.().catch(() => {});
          console.error('Unable to start avatar dispatcher; the next rerun will retry.');
        }
      },
    };
  } catch {
    await release?.().catch(() => {});
    return { avatars: { icons: state.icons, pending: false } };
  }
}

/** 独立后台进程负责建组、逐个入队，以及入队失败后的同步回退。 */
export async function dispatchAvatars(id: string, cacheDir: string, cliPath: string): Promise<void> {
  if (!batchIdPattern.test(id)) throw new Error('Invalid avatar batch ID.');
  try {
    const rooms = await readCache(batchPath(cacheDir, id), batchSchema);
    if (rooms) await prepareAvatars(rooms, cacheDir, pueueQueue(cliPath));
  } finally {
    await rm(batchPath(cacheDir, id), { force: true });
    await rm(lockPath(cacheDir), { recursive: true, force: true });
  }
}
