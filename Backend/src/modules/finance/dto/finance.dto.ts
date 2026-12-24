import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const REVENUE_CATEGORIES = new Set(['order_sale', 'other_revenue']);
const EXPENSE_CATEGORIES = new Set([
  'materials',
  'packaging',
  'shipping',
  'marketing',
  'fees',
  'other_expense',
]);

export const financeEntryIdParamSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, 'ID de lançamento inválido.');

export const financeCategorySchema = z.enum([
  'order_sale',
  'materials',
  'packaging',
  'shipping',
  'marketing',
  'fees',
  'other_revenue',
  'other_expense',
]);

export const financeOverviewQuerySchema = z.object({
  from: z
    .string()
    .trim()
    .regex(isoDateRegex, 'Data inicial deve usar o formato AAAA-MM-DD.')
    .optional(),
  to: z
    .string()
    .trim()
    .regex(isoDateRegex, 'Data final deve usar o formato AAAA-MM-DD.')
    .optional(),
  type: z.enum(['revenue', 'expense']).optional(),
  category: financeCategorySchema.optional(),
  limit: z.coerce.number().int().min(1).max(300).default(100),
});

export const createManualFinanceEntrySchema = z
  .object({
    type: z.enum(['revenue', 'expense']),
    category: financeCategorySchema,
    description: z
      .string()
      .trim()
      .min(3, 'Informe uma descrição de pelo menos 3 caracteres.')
      .max(180, 'Descrição muito longa.'),
    grossAmount: z.coerce
      .number()
      .positive('O valor deve ser maior que zero.')
      .max(1000000, 'Valor acima do limite permitido.'),
    feeAmount: z.coerce
      .number()
      .min(0, 'A taxa não pode ser negativa.')
      .max(1000000)
      .default(0),
    occurredAt: z
      .string()
      .trim()
      .regex(isoDateRegex, 'Data deve usar o formato AAAA-MM-DD.')
      .optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'revenue' && !REVENUE_CATEGORIES.has(data.category)) {
      ctx.addIssue({
        code: 'custom',
        path: ['category'],
        message: 'Escolha uma categoria válida para receita.',
      });
    }
    if (data.type === 'expense' && !EXPENSE_CATEGORIES.has(data.category)) {
      ctx.addIssue({
        code: 'custom',
        path: ['category'],
        message: 'Escolha uma categoria válida para despesa.',
      });
    }
    if (data.type === 'revenue' && data.feeAmount >= data.grossAmount) {
      ctx.addIssue({
        code: 'custom',
        path: ['feeAmount'],
        message: 'A taxa deve ser menor que o valor bruto da receita.',
      });
    }
  });

export const cancelFinanceEntrySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Informe o motivo do estorno.')
    .max(200)
    .default('Estornado manualmente'),
});

export type FinanceOverviewQueryDto = z.infer<
  typeof financeOverviewQuerySchema
>;
export type CreateManualFinanceEntryDto = z.infer<
  typeof createManualFinanceEntrySchema
>;
export type CancelFinanceEntryDto = z.infer<typeof cancelFinanceEntrySchema>;
