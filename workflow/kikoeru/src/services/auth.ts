import { join } from 'node:path';
import { z } from 'zod';
import { readCache, writeCache } from '../cache.ts';
import type { Config } from '../config.ts';
import type { ApiClient } from '../api/client.ts';
import { isUnauthorized } from '../api/client.ts';
import { login, validateToken } from '../api/auth.ts';

const authCacheSchema = z.object({ token: z.string().min(1), expiresAt: z.number().finite() });

export function createAuth(config: Config, client: ApiClient) {
  const cachePath = join(config.cacheDir, 'auth.json');
  let currentToken: string | undefined;
  let pendingLogin: Promise<string> | undefined;

  function signIn(): Promise<string> {
    pendingLogin ??= (async () => {
      const token = await login(client, config.username, config.password);
      await writeCache(cachePath, JSON.stringify({ token, expiresAt: Date.now() + 86_400_000 }));
      currentToken = token;
      return token;
    })().finally(() => { pendingLogin = undefined; });
    return pendingLogin;
  }

  async function getToken() {
    if (currentToken) return currentToken;
    const cached = await readCache(cachePath, authCacheSchema);
    if (cached && cached.expiresAt > Date.now()) {
      try {
        await validateToken(client, cached.token);
        currentToken = cached.token;
        return currentToken;
      } catch (error) {
        if (!isUnauthorized(error)) throw error;
      }
    }
    return signIn();
  }

  return {
    async request<T>(operation: (token: string) => Promise<T>): Promise<T> {
      const token = await getToken();
      try {
        return await operation(token);
      } catch (error) {
        if (!isUnauthorized(error)) throw error;
        const replacement = currentToken && currentToken !== token ? currentToken : await signIn();
        return operation(replacement);
      }
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
