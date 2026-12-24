import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const orderIdParamSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, 'ID de pedido inválido.');

export const orderStatusSchema = z.enum([
  'awaiting_payment',
  'paid',
  'preparing',
  'ready_for_pickup',
  'shipped',
  'delivered',
  'cancelled',
]);

export const fulfillmentMethodSchema = z.enum([
  'pickup_lafaiete',
  'pickup_congonhas',
  'shipping',
]);

export const orderItemInputSchema = z.object({
  productId: z.string().trim().regex(objectIdRegex, 'ID de produto inválido.'),
  variantSku: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'SKU inválido.')
    .max(64, 'SKU inválido.'),
  quantity: z.coerce
    .number()
    .int('A quantidade deve ser um número inteiro.')
    .min(1, 'A quantidade mínima é 1.')
    .max(50, 'Quantidade máxima por item é 50.'),
});

export const createStorefrontOrderSchema = z.object({
  fulfillmentMethod: fulfillmentMethodSchema,
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Adicione ao menos uma peça para reservar.')
    .max(30),
});

export const createManualOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Informe o nome do cliente.').max(120),
  customerEmail: z
    .union([z.string().trim().email('E-mail inválido.').toLowerCase(), z.literal('')])
    .optional(),
  customerPhone: z.string().trim().max(24).optional(),
  fulfillmentMethod: fulfillmentMethodSchema,
  discountAmount: z.coerce
    .number()
    .min(0, 'O desconto não pode ser negativo.')
    .max(100000)
    .default(0),
  markAsPaid: z.boolean().default(true),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Adicione ao menos uma peça à venda.')
    .max(30),
});

export const adminOrdersQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  channel: z.enum(['storefront', 'manual_admin']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(80),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['preparing', 'ready_for_pickup', 'shipped', 'delivered']),
});

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Informe o motivo do cancelamento.')
    .max(240)
    .default('Cancelado pelo cliente'),
});

export type CreateStorefrontOrderDto = z.infer<
  typeof createStorefrontOrderSchema
>;
export type CreateManualOrderDto = z.infer<typeof createManualOrderSchema>;
export type AdminOrdersQueryDto = z.infer<typeof adminOrdersQuerySchema>;
export type UpdateOrderStatusDto = z.infer<typeof updateOrderStatusSchema>;
export type CancelOrderDto = z.infer<typeof cancelOrderSchema>;
