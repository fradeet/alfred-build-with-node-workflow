import metadata from '../package.json' with { type: 'json' };

/** API、头像请求共用同一个工作流标识；不伪装浏览器。 */
export const userAgent = `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)`;

export function httpGet(url: URL, options: RequestInit, request: typeof fetch = fetch) {
  const headers = new Headers(options.headers);
  headers.set('User-Agent', userAgent);
  return request(url, { ...options, headers });
}
