import { execFile } from 'node:child_process';
import { dirname } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const group = 'bilibili-internal-avatars';

export interface AvatarQueue {
  available(): Promise<boolean>;
  /** 将整个头像批次提交为一个 pueue 任务。 */
  add(id: string, cacheDir: string): Promise<boolean>;
}

/** 不把 Cookie 或其他宿主凭据交给 pueue 保存为任务环境。 */
export function queueEnvironment(): NodeJS.ProcessEnv {
  return Object.fromEntries([
    'PATH', 'HOME', 'USER', 'TMPDIR', 'LANG', 'LC_ALL', 'XDG_CONFIG_HOME',
    'PUEUE_CONFIG_PATH',
  ].flatMap(key => process.env[key] === undefined ? [] : [[key, process.env[key]!]]));
}

export function pueueQueue(cliPath: string): AvatarQueue {
  const run = (args: string[]) => execute('pueue', args, {
    env: queueEnvironment(), timeout: 2000, maxBuffer: 64 * 1024,
  });
  let prepared: Promise<void> | undefined;
  return {
    async available() {
      try {
        // Read-only foreground probe; group creation belongs to the dispatcher.
        await run(['status', 'columns=id', 'last', '1']);
        return true;
      } catch { return false; }
    },
    async add(id, cacheDir) {
      try {
        prepared ??= (async () => {
          // Preserve existing group concurrency and pause state.
          await run(['group', 'add', '--parallel', '1', group]).catch(() => {});
          await run(['status', '--group', group, 'columns=id', 'last', '1']);
        })();
        await prepared;
        await run([
          'add', '--escape', '--group', group, '--label', `avatars:${id}`,
          '--print-task-id', '--working-directory', dirname(cliPath), '--',
          process.execPath, cliPath, 'avatar', 'download-batch', id, '--cache-dir', cacheDir,
        ]);
        return true;
      } catch { return false; }
    },
  };
}
