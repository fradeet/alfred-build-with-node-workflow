import { bearer } from './client.ts';
import type { ApiClient } from './client.ts';
import { reviewSchema } from './schemas.ts';
import type { FavouriteStatus } from './schemas.ts';

export async function listReviews(client: ApiClient, token: string, status: FavouriteStatus) {
  return reviewSchema.parse(await client.get('review', {
    headers: bearer(token),
    searchParams: { filter: status, order: 'updated_at', sort: 'desc' },
  }).json());
}
