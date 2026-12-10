import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export function runtimeConfig(options: { cacheDir?: string }) {
  return {
    cookie: process.env.BI_BILIBILI_COOKIES ?? '',
    cacheDir: resolve(options.cacheDir || process.env.alfred_workflow_cache || join(tmpdir(), 'bilibili-internal')),
    pollStartedAt: process.env.BI_AVATAR_POLL_STARTED_AT,
    cliPath: resolve(process.argv[1]!),
  };
}
