import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const stockMovementTypeSchema = z.enum([
  'inbound',
  'manual_out',
  'adjustment',
  'reservation',
  'release',
  'sale_deduction',
]);

export const inventoryOverviewQuerySchema = z.object({
  threshold: z.coerce.number().int().min(1).max(50).default(2),
});

export const stockMovementsQuerySchema = z.object({
  productId: z
    .string()
    .trim()
    .regex(objectIdRegex, 'ID de produto inválido.')
    .optional(),
  variantSku: z.string().trim().toUpperCase().min(1).max(64).optional(),
  type: stockMovementTypeSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const createManualMovementSchema = z
  .object({
    productId: z
      .string()
      .trim()
      .regex(objectIdRegex, 'ID de produto inválido.'),
    variantSku: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, 'SKU inválido.')
      .max(64, 'SKU muito longo.'),
    type: z.enum(['inbound', 'manual_out', 'adjustment']),
    quantity: z.coerce
      .number()
      .int('A quantidade deve ser um número inteiro.')
      .min(0, 'A quantidade não pode ser negativa.')
      .max(100000),
    reason: z
      .string()
      .trim()
      .min(3, 'Informe o motivo da movimentação.')
      .max(240, 'Motivo muito longo.'),
  })
  .superRefine((data, ctx) => {
    if (
      (data.type === 'inbound' || data.type === 'manual_out') &&
      data.quantity < 1
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: 'A quantidade deve ser pelo menos 1 para entrada ou saída.',
      });
    }
  });

export type InventoryOverviewQueryDto = z.infer<
  typeof inventoryOverviewQuerySchema
>;
export type StockMovementsQueryDto = z.infer<typeof stockMovementsQuerySchema>;
export type CreateManualMovementDto = z.infer<
  typeof createManualMovementSchema
>;
