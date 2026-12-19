import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { z } from 'zod';
import { AppError } from './errors.ts';

const environmentSchema = z.object({
  BASE_URL: z.string().trim().url().refine((value) => {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol)
      && !url.username && !url.password && !url.search && !url.hash;
  }).transform((value) => value.replace(/\/+$/, '')),
  MANAGE_TOKEN: z.string().trim().transform((value) => value.replace(/^Bearer\s+/i, ''))
    .pipe(z.string().min(1).regex(/^[\x21-\x7e]+$/)),
  USER_ID: z.preprocess((value) => value === '' ? undefined : value,
    z.string().trim().regex(/^[1-9]\d*$/).optional()),
});

export function loadConfig(envFile?: string, environment: NodeJS.ProcessEnv = process.env) {
  let fileEnvironment: NodeJS.ProcessEnv = {};
  if (envFile) {
    try {
      fileEnvironment = parseEnv(readFileSync(envFile, 'utf8'));
    } catch {
      throw new AppError('Unable to read the configuration file specified by --env-file.');
    }
  }
  const result = environmentSchema.safeParse({ ...fileEnvironment, ...environment });
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new AppError(`Check configuration: ${fields.join(', ')}.`);
  }
  return {
    baseUrl: result.data.BASE_URL,
    token: result.data.MANAGE_TOKEN,
    userId: result.data.USER_ID,
  };
}

export type Config = ReturnType<typeof loadConfig>;
