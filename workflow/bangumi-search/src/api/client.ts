import ky from 'ky';
import metadata from '../../package.json' with { type: 'json' };
import type { Config } from '../config.ts';

export function createClient(config: Config) {
  return ky.create({
    baseUrl: `${config.endpoint}/`,
    headers: { accept: 'application/json', 'user-agent': `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)` },
    timeout: 10_000,
    totalTimeout: 15_000,
    // Subject search is a read-only query, so retrying the POST is safe.
    retry: { limit: 1, methods: ['post'], statusCodes: [408, 429, 500, 502, 503, 504] },
    hooks: {
      beforeRequest: [({ request }) => {
        if (config.debug) console.error(`[HTTP] ${request.method} ${new URL(request.url).pathname}${new URL(request.url).search}`);
      }],
    },
  });
}

export type ApiClient = ReturnType<typeof createClient>;
