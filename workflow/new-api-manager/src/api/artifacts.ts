import { z } from 'zod';
import type { Config } from '../config.ts';
import { AppError } from '../errors.ts';
import { getJSON } from './client.ts';

const contentURL = z.string().url().refine((value) => {
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
});

const artifactSchema = z.object({
  key: z.string().min(1),
  type: z.string().min(1),
  mime_type: z.string().optional(),
  content_url: contentURL,
}).loose();

const artifactResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    task_id: z.string().min(1),
    artifacts: z.array(artifactSchema),
    legacy_content_url: contentURL.optional(),
    legacy_audio_clips: z.array(z.object({
      audio_url: contentURL,
      title: z.string().optional(),
    }).loose()).optional(),
  }).loose(),
}).loose();

export type ArtifactData = z.infer<typeof artifactResponseSchema>['data'];

export async function listArtifacts(config: Config, taskId: string, debug = false) {
  const body = await getJSON(config, `api/task/${encodeURIComponent(taskId)}/artifacts`, 'usage:read', debug);
  const response = artifactResponseSchema.parse(body);
  if (response.data.task_id !== taskId) throw new AppError('The API returned artifacts for a different task.');
  return response;
}
