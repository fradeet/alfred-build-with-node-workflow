import { z } from 'zod';

export const subjectSchema = z.object({
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  name: z.string(),
  name_cn: z.string(),
  date: z.string().nullable().optional(),
  rating: z.object({ score: z.number().nullable() }).optional(),
});

export type Subject = z.infer<typeof subjectSchema>;

const searchResponseSchema = z.object({ data: z.array(z.unknown()) });

export function parseSearchResponse(response: unknown): Subject[] {
  const envelope = searchResponseSchema.safeParse(response);
  if (!envelope.success) throw new Error('Unexpected response from Bangumi');
  // Keep the rows this workflow can render; a single malformed row must not drop the page.
  return envelope.data.data.flatMap((row) => {
    const result = subjectSchema.safeParse(row);
    return result.success ? [result.data] : [];
  });
}
