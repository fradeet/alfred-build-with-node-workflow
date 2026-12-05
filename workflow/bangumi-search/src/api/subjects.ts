import type { ApiClient } from './client.ts';
import { parseSearchResponse, type Subject } from './schemas.ts';

// The Bangumi search server accepts at most 20 results per page.
const SEARCH_LIMIT = 20;

export async function searchSubjects(client: ApiClient, keyword: string): Promise<Subject[]> {
  const response = await client.post('v0/search/subjects', {
    searchParams: { limit: String(SEARCH_LIMIT) },
    json: { keyword, filter: { type: [2] } },
  }).json<unknown>();
  return parseSearchResponse(response);
}
