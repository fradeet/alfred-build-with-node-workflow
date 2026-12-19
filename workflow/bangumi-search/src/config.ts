const DEFAULT_ENDPOINT = 'https://api.bgm.tv';

export interface Config {
  endpoint: string;
  debug: boolean;
}

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): Config {
  const raw = environment.BANGUMI_API_ENDPOINT?.trim();
  const endpoint = raw ? raw.replace(/\/+$/, '') : DEFAULT_ENDPOINT;
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error('BANGUMI_API_ENDPOINT is not a valid URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('BANGUMI_API_ENDPOINT must be an HTTP(S) URL without credentials, query or fragment');
  }
  return { endpoint, debug: environment.alfred_debug === '1' };
}
