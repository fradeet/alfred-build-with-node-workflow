import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { z } from 'zod';

const httpUrl = z.string().trim().url().refine((value) => {
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
    && !url.search && !url.hash;
}, 'Expected an HTTP(S) URL without credentials, query or fragment')
  .transform((value) => value.replace(/\/+$/, ''));

const environmentSchema = z.object({
  KIKOERU_API_ENDPOINT: httpUrl,
  KIKOERU_FRONTEND_URL: httpUrl,
  KIKOERU_USERNAME: z.string().trim().min(1),
  KIKOERU_PASSWORD: z.string().min(1),
  alfred_workflow_cache: z.string().min(1),
});

export function loadConfig(environment: NodeJS.ProcessEnv = process.env) {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Check workflow configuration: ${fields.join(', ')}`);
  }
  const env = result.data;
  const namespace = createHash('sha256')
    .update(JSON.stringify([env.KIKOERU_API_ENDPOINT, env.KIKOERU_USERNAME]))
    .digest('hex');
  return {
    apiEndpoint: env.KIKOERU_API_ENDPOINT,
    frontendUrl: env.KIKOERU_FRONTEND_URL,
    username: env.KIKOERU_USERNAME,
    password: env.KIKOERU_PASSWORD,
    cacheDir: join(env.alfred_workflow_cache, namespace),
  };
}

export type Config = ReturnType<typeof loadConfig>;
