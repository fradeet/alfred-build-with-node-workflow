import { join } from 'node:path';
import { hasFile, writeCache } from '../cache.ts';
import type { Config } from '../config.ts';
import { bearer } from '../api/client.ts';
import type { ApiClient } from '../api/client.ts';
import type { ReviewWork } from '../api/schemas.ts';
import type { Auth } from './auth.ts';

export async function cacheCovers(config: Config, client: ApiClient, auth: Auth, works: ReviewWork[]) {
  const paths = new Map<number, string>();
  const pending = [...new Set(works.map((work) => work.id))];
  async function worker() {
    for (let id = pending.shift(); id !== undefined; id = pending.shift()) {
      const path = join(config.cacheDir, 'work_cover_images', 'sam', `${id}.jpg`);
      try {
        if (!await hasFile(path)) {
          const bytes = await auth.request(async (token) => {
            const response = await client.get(`cover/${id}`, {
              headers: { ...bearer(token), accept: 'image/*' },
              searchParams: { type: 'sam' },
              maxResponseSize: 10 * 1024 * 1024,
            });
            if (!response.headers.get('content-type')?.startsWith('image/')) {
              throw new Error('Expected an image response');
            }
            const data = new Uint8Array(await response.arrayBuffer());
            if (!data.length) throw new Error('Empty cover response');
            return data;
          });
          await writeCache(path, bytes);
        }
        paths.set(id, path);
      } catch {
        console.error(`[Cover] Unable to cache work ${id}; showing result without a cover`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, pending.length) }, worker));
  return paths;
}
