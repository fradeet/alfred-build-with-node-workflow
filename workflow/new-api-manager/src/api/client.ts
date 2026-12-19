import ky, { HTTPError } from 'ky';
import metadata from '../../package.json' with { type: 'json' };
import type { Config } from '../config.ts';
import { AppError } from '../errors.ts';

export async function getJSON(config: Config, path: string, scope: 'log:read' | 'usage:read', debug = false, searchParams?: URLSearchParams): Promise<unknown> {
  const headers: Record<string, string> = {
    authorization: `Bearer ${config.token}`,
    accept: 'application/json',
    'user-agent': `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)`,
  };
  if (config.userId) headers['New-Api-User'] = config.userId;
  const client = ky.create({
    baseUrl: `${config.baseUrl}/`,
    headers,
    redirect: 'error',
    timeout: 10_000,
    totalTimeout: 15_000,
    retry: { limit: 1, methods: ['get'], statusCodes: [408, 429, 500, 502, 503, 504] },
    hooks: {
      beforeRequest: [({ request }) => {
        if (debug) console.error(`[HTTP] GET ${new URL(request.url).pathname}`);
      }],
      afterResponse: [({ response }) => { if (debug) console.error(`[HTTP] ${response.status}`); }],
    },
  });
  const denied = () => new AppError(`Access denied. Check account permissions and enable ${scope} on the system access token.`);
  let body: unknown;
  try {
    body = await client.get(path, searchParams ? { searchParams } : {}).json<unknown>();
  } catch (error) {
    if (error instanceof HTTPError && error.response.status === 403) throw denied();
    throw error;
  }
  if (typeof body === 'object' && body !== null && 'success' in body && body.success === false) {
    if ('code' in body && body.code === 'ACCESS_TOKEN_SCOPE_DENIED') throw denied();
    throw new AppError('The API reported a failure. Check token permissions, account status, and site configuration.');
  }
  return body;
}
