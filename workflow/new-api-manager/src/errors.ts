import { HTTPError, TimeoutError } from 'ky';
import { CommanderError } from 'commander';
import { ZodError } from 'zod';

export class AppError extends Error {}

export function errorMessage(error: unknown): string {
  if (error instanceof HTTPError) {
    if (error.response.status === 401) return 'Authentication failed. Check MANAGE_TOKEN and set USER_ID if required.';
    if (error.response.status === 403) return 'Access denied. Use an administrator system access token with task read permissions.';
    if (error.response.status === 404) return 'The task or resource was not found. Its results may not have been retained.';
    return `API request failed (HTTP ${error.response.status}). Try again later.`;
  }
  if (error instanceof TimeoutError) return 'The API request timed out. Try again later.';
  if (error instanceof ZodError || error instanceof SyntaxError) return 'The API returned an unexpected response format.';
  if (error instanceof AppError || error instanceof CommanderError) return error.message;
  return 'Unable to connect to New API. Check the site URL and network connection.';
}
