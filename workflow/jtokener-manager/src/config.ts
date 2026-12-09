import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { InputError } from './dates.ts';

export function loadDatabaseUrl(envFile?: string, environment = process.env): string {
  let fileEnvironment: NodeJS.ProcessEnv = {};
  if (envFile) {
    try { fileEnvironment = parseEnv(readFileSync(envFile, 'utf8')); }
    catch { throw new InputError('Unable to read the file specified by --env-file.'); }
  }
  const value = (environment.DB_URL ?? fileEnvironment.DB_URL)?.trim();
  try {
    const url = new URL(value ?? '');
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length <= 1) {
      throw new Error();
    }
  } catch {
    throw new InputError('Set DB_URL to a PostgreSQL connection URL with a database name.');
  }
  return value!;
}
