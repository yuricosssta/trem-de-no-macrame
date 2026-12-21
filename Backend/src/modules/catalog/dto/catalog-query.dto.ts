import { z } from 'zod';

export const catalogQuerySchema = z.object({
  category: z.enum(['decoracao', 'mesa-posta', 'bolsas']).optional(),
  collection: z.string().trim().min(1).max(60).optional(),
});

export type CatalogQueryDto = z.infer<typeof catalogQuerySchema>;
