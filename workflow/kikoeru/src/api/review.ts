import { bearer } from './client.ts';
import type { ApiClient } from './client.ts';
import { reviewSchema } from './schemas.ts';
import type { ReviewQuery } from './schemas.ts';

export async function listReviews(client: ApiClient, token: string, query: ReviewQuery) {
  return reviewSchema.parse(await client.get('review', {
    headers: bearer(token),
    searchParams: { filter: query.status, order: query.order, sort: query.sort },
  }).json());
}
