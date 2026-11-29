import type { Config } from '../config.ts';
import { createClient } from '../api/client.ts';
import { listReviews } from '../api/review.ts';
import type { FavouriteStatus } from '../api/schemas.ts';
import { createAuth } from './auth.ts';
import { cacheCovers } from './cover.ts';

export async function listFavourites(config: Config, status: FavouriteStatus, debug = false) {
  const client = createClient(config, debug);
  const auth = createAuth(config, client);
  const { works } = await auth.request((token) => listReviews(client, token, status));
  const covers = await cacheCovers(config, client, auth, works);
  return { works, covers };
}
