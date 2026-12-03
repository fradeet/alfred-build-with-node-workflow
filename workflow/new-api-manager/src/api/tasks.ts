import ky from 'ky';
import { z } from 'zod';
import type { Config } from '../config.ts';
import { AppError } from '../errors.ts';

const timestamp = z.number().int().nonnegative();
export const taskSchema = z.object({
  id: z.number().int(),
  task_id: z.string().min(1),
  platform: z.string(),
  action: z.string(),
  status: z.string(),
  progress: z.string(),
  user_id: z.number().int(),
  username: z.string().optional(),
  channel_id: z.number().int(),
  properties: z.object({
    origin_model_name: z.string().nullish(),
    upstream_model_name: z.string().nullish(),
  }).loose().nullish(),
  admin_info: z.object({
    task_plugin: z.object({
      name: z.string().nullish(),
    }).loose().nullish(),
  }).loose().nullish(),
  submit_time: timestamp,
  start_time: timestamp,
  finish_time: timestamp,
  fail_reason: z.string(),
}).loose();

const responseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    page: z.number().int().positive(),
    page_size: z.number().int().min(1).max(100),
    total: z.number().int().nonnegative(),
    items: z.array(taskSchema),
  }).loose(),
}).loose();

export type Task = z.infer<typeof taskSchema>;
export type TaskResponse = z.infer<typeof responseSchema>;
export type TaskPage = TaskResponse['data'];
export type TaskQuery = {
  page: number;
  pageSize: number;
  taskId?: string;
  status?: string;
  platform?: string;
  action?: string;
  channelId?: number;
  startTimestamp?: number;
  endTimestamp?: number;
};

export async function listTasks(config: Config, query: TaskQuery, debug = false): Promise<TaskResponse> {
  if (query.startTimestamp && query.endTimestamp && query.startTimestamp > query.endTimestamp) {
    throw new AppError('--start-timestamp must not be later than --end-timestamp.');
  }
  const searchParams = new URLSearchParams({ p: String(query.page), page_size: String(query.pageSize) });
  const filters = {
    task_id: query.taskId?.trim(), status: query.status, platform: query.platform,
    action: query.action, channel_id: query.channelId,
    start_timestamp: query.startTimestamp, end_timestamp: query.endTimestamp,
  };
  for (const [name, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') searchParams.set(name, String(value));
  }
  const headers: Record<string, string> = { authorization: `Bearer ${config.token}`, accept: 'application/json' };
  if (config.userId) headers['New-Api-User'] = config.userId;
  const client = ky.create({
    baseUrl: `${config.baseUrl}/`,
    headers,
    redirect: 'error',
    timeout: 10_000,
    totalTimeout: 15_000,
    retry: { limit: 1, methods: ['get'], statusCodes: [408, 429, 500, 502, 503, 504] },
    hooks: {
      beforeRequest: [() => { if (debug) console.error('[HTTP] GET /api/task'); }],
      afterResponse: [({ response }) => { if (debug) console.error(`[HTTP] ${response.status}`); }],
    },
  });
  const body = await client.get('api/task', { searchParams }).json<unknown>();
  if (typeof body === 'object' && body !== null && 'success' in body && body.success === false) {
    throw new AppError('The API reported a failure. Check token permissions, account status, and site configuration.');
  }
  return responseSchema.parse(body);
}
