import { HTTPError, TimeoutError } from 'ky';
import { CommanderError } from 'commander';
import { ZodError } from 'zod';

export class AppError extends Error {}

export function errorMessage(error: unknown): string {
  if (error instanceof HTTPError) {
    if (error.response.status === 401) return '鉴权失败，请检查 MANAGE_TOKEN，必要时配置 USER_ID。';
    if (error.response.status === 403) return '权限不足，请使用具备任务读取权限的管理员系统访问令牌。';
    return `任务日志请求失败（HTTP ${error.response.status}），请稍后重试。`;
  }
  if (error instanceof TimeoutError) return '获取任务日志超时，请稍后重试。';
  if (error instanceof ZodError || error instanceof SyntaxError) return 'API 返回的数据格式不符合预期。';
  if (error instanceof AppError || error instanceof CommanderError) return error.message;
  return '无法连接 New API，请检查站点地址和网络连接。';
}
