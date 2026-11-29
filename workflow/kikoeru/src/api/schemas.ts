import { z } from 'zod';

export const statusSchema = z.enum(['marked', 'listening', 'listened', 'replay', 'postponed']);
export type FavouriteStatus = z.infer<typeof statusSchema>;

export const reviewQuerySchema = z.object({
  status: statusSchema,
  order: z.enum(['release', 'id', 'dl_count', 'price', 'review_count', 'rate_average_2dp', 'nsfw', 'updated_at']).default('updated_at'),
  sort: z.enum(['asc', 'desc']).default('desc'),
});
export type ReviewQuery = z.infer<typeof reviewQuerySchema>;

export const loginSchema = z.object({ token: z.string().min(1) });
export const currentUserSchema = z.object({
  user: z.object({ name: z.string(), group: z.string() }),
  auth: z.boolean(),
});

// Validate the fields this workflow consumes; extra server metadata is ignored.
export const reviewSchema = z.object({
  works: z.array(z.object({
    id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    title: z.string(),
    tags: z.array(z.object({ name: z.string().nullable() })),
  })),
  pagination: z.object({
    currentPage: z.number().int(),
    pageSize: z.number().int(),
    totalCount: z.number().int(),
  }),
});

export type ReviewWork = z.infer<typeof reviewSchema>['works'][number];
