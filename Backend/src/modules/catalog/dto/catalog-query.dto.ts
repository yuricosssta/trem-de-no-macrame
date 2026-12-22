import { z } from 'zod';

export const catalogQuerySchema = z.object({
  category: z.string().trim().min(1).max(60).optional(),
  collection: z.string().trim().min(1).max(60).optional(),
});

export type CatalogQueryDto = z.infer<typeof catalogQuerySchema>;
