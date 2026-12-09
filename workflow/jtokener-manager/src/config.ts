import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { InputError } from './dates.ts';

export const workflowDatabaseVariables = ['JTM_DB_ENDPOINT', 'JTM_DB_USERNAME', 'JTM_DB_PASSWORD', 'JTM_DB_NAME'] as const;
export const workflowMappingVariables = ['JTM_MAPPING_FILE', 'alfred_workflow_data'] as const;

function workflowDatabaseUrl(environment: NodeJS.ProcessEnv): string {
  const endpoint = environment.JTM_DB_ENDPOINT?.trim();
  const username = environment.JTM_DB_USERNAME?.trim();
  const database = environment.JTM_DB_NAME?.trim() || 'billing_token';
  if (!endpoint || !username) {
    throw new InputError('Complete Database IP:Port and Database Username in Workflow Configuration.');
  }
  let url: URL;
  try {
    url = new URL(`postgresql://${endpoint}`);
    if (!url.hostname || url.username || url.password || (url.pathname && url.pathname !== '/') || url.search || url.hash) {
      throw new Error();
    }
  } catch {
    throw new InputError('Set Database IP:Port to a host and port without a protocol or database path.');
  }
  url.username = encodeURIComponent(username);
  url.password = encodeURIComponent(environment.JTM_DB_PASSWORD ?? '');
  url.pathname = `/${encodeURIComponent(database)}`;
  return url.toString();
}

export function loadEnvironment(envFile?: string, environment = process.env): NodeJS.ProcessEnv {
  let fileEnvironment: NodeJS.ProcessEnv = {};
  if (envFile) {
    try { fileEnvironment = parseEnv(readFileSync(envFile, 'utf8')); }
    catch { throw new InputError('Unable to read the file specified by --env-file.'); }
  }
  // Alfred uses the visible Workflow Configuration fields. Keep DB_URL only
  // as a standalone CLI compatibility path; never let it override these fields.
  return { ...fileEnvironment, ...environment };
}

export function loadDatabaseUrl(envFile?: string, environment = process.env): string {
  const settings = loadEnvironment(envFile, environment);
  if (workflowDatabaseVariables.some(key => settings[key] !== undefined)) {
    return workflowDatabaseUrl(settings);
  }
  const value = settings.DB_URL?.trim();
  try {
    const url = new URL(value ?? '');
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length <= 1) {
      throw new Error();
    }
  } catch {
    throw new InputError('Configure database access in Workflow Configuration, or set DB_URL for standalone CLI use.');
  }
  return value!;
}
