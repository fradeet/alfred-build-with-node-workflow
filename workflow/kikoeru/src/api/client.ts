import ky, { HTTPError } from 'ky';
import metadata from '../../package.json' with { type: 'json' };
import type { Config } from '../config.ts';

export function createClient(config: Config, debug = false) {
  return ky.create({
    baseUrl: `${config.apiEndpoint}/`,
    headers: { accept: 'application/json', 'user-agent': `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)` },
    timeout: 10_000,
    totalTimeout: 15_000,
    retry: { limit: 1, methods: ['get'], statusCodes: [408, 429, 500, 502, 503, 504] },
    hooks: {
      beforeRequest: [({ request }) => {
        if (debug) console.error(`[HTTP] ${request.method} ${new URL(request.url).pathname}`);
      }],
    },
  });
}

export type ApiClient = ReturnType<typeof createClient>;
export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
export const isUnauthorized = (error: unknown): boolean =>
  error instanceof HTTPError && error.response.status === 401;
