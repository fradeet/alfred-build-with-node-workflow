import { HTTPError, TimeoutError } from 'ky';
import { ZodError } from 'zod';
import type { ScriptFilter } from 'alfred-types';

export function emptyFeedback(): ScriptFilter {
  return { items: [{ title: 'No works in this list', subtitle: 'Try another listening status', valid: false }] };
}

export function errorMessage(error: unknown): string {
  if (error instanceof HTTPError) {
    if (error.response.status === 401) return 'Authentication failed. Check your username and password.';
    return `API request failed (HTTP ${error.response.status}). Check the server and try again.`;
  }
  if (error instanceof TimeoutError) return 'The server timed out. Try again.';
  if (error instanceof ZodError || error instanceof SyntaxError) return 'The API returned an unexpected response.';
  return error instanceof Error ? error.message : 'Unable to load results';
}

export function errorFeedback(message: string): ScriptFilter {
  return { items: [{ title: 'Error: Unable to Load Results', subtitle: message, valid: false }] };
}
