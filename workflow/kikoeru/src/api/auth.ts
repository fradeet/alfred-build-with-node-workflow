import { bearer } from './client.ts';
import type { ApiClient } from './client.ts';
import { currentUserSchema, loginSchema } from './schemas.ts';

export async function login(client: ApiClient, username: string, password: string): Promise<string> {
  const response = await client.post('auth/me', { json: { name: username, password }, retry: 0 }).json();
  return loginSchema.parse(response).token;
}

export async function validateToken(client: ApiClient, token: string): Promise<void> {
  currentUserSchema.parse(await client.get('auth/me', { headers: bearer(token) }).json());
}
