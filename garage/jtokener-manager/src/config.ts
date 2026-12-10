import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { z } from 'zod';
import { parseChannelMappings, type ChannelMapping } from './mappings.ts';
import { InputError } from './dates.ts';

export const workflowDatabaseVariables = ['JTM_DB_ENDPOINT', 'JTM_DB_USERNAME', 'JTM_DB_PASSWORD', 'JTM_DB_NAME'] as const;
export const workflowMappingVariables = ['JTM_CHANNEL_MAPPINGS'] as const;

const requiredDatabaseSettings = 'Complete Database IP:Port and Database Username in Workflow Configuration.';
const invalidEndpoint = 'Set Database IP:Port to a host and port without a protocol or database path.';
const invalidDatabaseUrl = 'Configure database access in Workflow Configuration, or set DB_URL for standalone CLI use.';

const endpointSchema = z.string().trim().min(1, requiredDatabaseSettings).pipe(z.string().refine(value => {
  try {
    const url = new URL(`postgresql://${value}`);
    return !!url.hostname && !url.username && !url.password && (!url.pathname || url.pathname === '/') && !url.search && !url.hash;
  } catch { return false; }
}, invalidEndpoint));
const workflowDatabaseSchema = z.object({
  JTM_DB_ENDPOINT: endpointSchema.prefault(''),
  JTM_DB_USERNAME: z.string().trim().min(1, requiredDatabaseSettings).prefault(''),
  JTM_DB_PASSWORD: z.string().default(''),
  JTM_DB_NAME: z.string().trim().transform(value => value || 'billing_token').prefault(''),
});
const databaseUrlSchema = z.string().trim().refine(value => {
  try {
    const url = new URL(value);
    return ['postgres:', 'postgresql:'].includes(url.protocol) && !!url.hostname && url.pathname.length > 1;
  } catch { return false; }
}, invalidDatabaseUrl).prefault('');

function workflowDatabaseUrl(environment: NodeJS.ProcessEnv): string {
  const result = workflowDatabaseSchema.safeParse(environment);
  if (!result.success) {
    // Preserve the missing-settings error before validating endpoint syntax.
    const missing = result.error.issues.find(issue => issue.message === requiredDatabaseSettings);
    throw new InputError(missing?.message ?? result.error.issues[0]!.message);
  }
  const settings = result.data;
  const url = new URL(`postgresql://${settings.JTM_DB_ENDPOINT}`);
  url.username = encodeURIComponent(settings.JTM_DB_USERNAME);
  url.password = encodeURIComponent(settings.JTM_DB_PASSWORD);
  url.pathname = `/${encodeURIComponent(settings.JTM_DB_NAME)}`;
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
  const result = databaseUrlSchema.safeParse(settings.DB_URL);
  if (!result.success) throw new InputError(invalidDatabaseUrl);
  return result.data;
}

export function loadChannelMappings(envFile?: string, explicit?: string, environment = process.env): ChannelMapping[] {
  return parseChannelMappings(explicit ?? loadEnvironment(envFile, environment).JTM_CHANNEL_MAPPINGS ?? '');
}
