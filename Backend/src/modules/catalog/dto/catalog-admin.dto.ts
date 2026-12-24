import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug deve ter pelo menos 2 caracteres.')
  .max(80, 'Slug deve ter no máximo 80 caracteres.')
  .regex(slugRegex, 'Use apenas letras minúsculas, números e hífens no slug.');

export const entityIdParamSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, 'ID inválido.');

export const swatchKeySchema = z.enum([
  'cru',
  'bege',
  'camel',
  'terracota',
  'salvia',
  'pinho',
]);

export const illustrationKeySchema = z.enum([
  'clutch-mare',
  'cachepo-cascata',
  'porta-guardanapo-folhagem',
]);

export const productImageSchema = z.object({
  key: z.string().trim().min(1, 'Chave da imagem obrigatória.').max(240),
  url: z.string().trim().url('URL da imagem inválida.').max(1000),
  alt: z.string().trim().min(1, 'Texto alternativo obrigatório.').max(180),
  isPrimary: z.boolean().default(false),
  colorKey: swatchKeySchema.optional(),
  provider: z.enum(['r2', 'noop']).optional().default('r2'),
});

export const productVariantInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'SKU deve ter ao menos 2 caracteres.')
    .max(64, 'SKU deve ter no máximo 64 caracteres.'),
  colorKey: swatchKeySchema,
  colorLabel: z.string().trim().min(2, 'Informe o nome da cor.').max(40),
  kitSize: z.coerce.number().int().min(2).max(100).optional(),
  price: z.coerce
    .number()
    .positive('O preço da variante deve ser maior que zero.')
    .max(100000),
  unitCost: z.coerce
    .number()
    .min(0, 'O custo unitário não pode ser negativo.')
    .max(100000)
    .default(0),
  currentStock: z.coerce
    .number()
    .int('O estoque deve ser um número inteiro.')
    .min(0, 'O estoque não pode ser negativo.')
    .max(100000)
    .default(0),
  isAvailable: z.boolean().default(true),
});

function validateProductVariants(
  variationType: 'unique' | 'simple_color' | 'composite_matrix',
  variants: Array<{ sku: string; kitSize?: number; currentStock: number }>,
  ctx: z.RefinementCtx,
): void {
  const seenSkus = new Set<string>();
  for (const variant of variants) {
    if (seenSkus.has(variant.sku)) {
      ctx.addIssue({
        code: 'custom',
        path: ['variants'],
        message: `SKU duplicado dentro do produto: "${variant.sku}".`,
      });
      return;
    }
    seenSkus.add(variant.sku);
  }

  if (variationType === 'unique') {
    if (variants.length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['variants'],
        message: 'Produtos do tipo "peça única" devem ter exatamente 1 variante.',
      });
    } else if (variants[0].currentStock > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['variants'],
        message: 'Produtos do tipo "peça única" podem ter no máximo 1 unidade em estoque.',
      });
    }
  }

  if (variationType === 'composite_matrix') {
    const missingKit = variants.some(
      (variant) => typeof variant.kitSize !== 'number' || variant.kitSize < 2,
    );
    if (missingKit) {
      ctx.addIssue({
        code: 'custom',
        path: ['variants'],
        message:
          'Produtos com matriz cor × kit exigem "tamanho do kit" (>= 2) em todas as variantes.',
      });
    }
  }
}

export const productBaseFields = z.object({
  slug: slugSchema,
  categorySlug: slugSchema,
  collectionSlug: slugSchema,
  typeLabel: z.string().trim().min(2, 'Informe o tipo da peça.').max(60),
  name: z.string().trim().min(2, 'Informe o nome da peça.').max(80),
  subtitle: z.string().trim().min(2, 'Informe um subtítulo.').max(180),
  variationType: z.enum(['unique', 'simple_color', 'composite_matrix']),
  badgeLabel: z.string().trim().min(2, 'Informe o selo.').max(40),
  illustrationKey: illustrationKeySchema.default('cachepo-cascata'),
  composition: z.string().trim().max(120).optional(),
  dimensions: z.string().trim().min(2, 'Informe as dimensões.').max(160),
  materials: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  images: z.array(productImageSchema).max(12).default([]),
  variants: z
    .array(productVariantInputSchema)
    .min(1, 'Cadastre pelo menos 1 variante.')
    .max(40),
  artisanNotes: z.array(z.string().trim().min(1).max(260)).max(10).default([]),
});

export const createProductSchema = productBaseFields.superRefine((data, ctx) => {
  validateProductVariants(data.variationType, data.variants, ctx);
});

export const updateProductSchema = productBaseFields
  .partial()
  .superRefine((data, ctx) => {
    if (data.variationType && data.variants) {
      validateProductVariants(data.variationType, data.variants, ctx);
    } else if (data.variants) {
      const seenSkus = new Set<string>();
      for (const variant of data.variants) {
        if (seenSkus.has(variant.sku)) {
          ctx.addIssue({
            code: 'custom',
            path: ['variants'],
            message: `SKU duplicado dentro do produto: "${variant.sku}".`,
          });
          return;
        }
        seenSkus.add(variant.sku);
      }
    }
  });

export const toggleStatusSchema = z.object({
  isActive: z.boolean(),
});

export const createCategorySchema = z.object({
  slug: slugSchema,
  label: z.string().trim().min(2, 'Informe o nome da categoria.').max(60),
  description: z
    .string()
    .trim()
    .min(4, 'Informe uma descrição breve.')
    .max(200),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine(
    (data) =>
      data.slug !== undefined ||
      data.label !== undefined ||
      data.description !== undefined ||
      data.sortOrder !== undefined,
    'Informe ao menos um campo para atualizar.',
  );

export const createCollectionSchema = z.object({
  slug: slugSchema,
  label: z.string().trim().min(2, 'Informe o nome da coleção.').max(60),
  description: z
    .string()
    .trim()
    .min(4, 'Informe uma descrição breve.')
    .max(240),
  isFeatured: z.boolean().default(false),
});

export const updateCollectionSchema = createCollectionSchema
  .partial()
  .refine(
    (data) =>
      data.slug !== undefined ||
      data.label !== undefined ||
      data.description !== undefined ||
      data.isFeatured !== undefined,
    'Informe ao menos um campo para atualizar.',
  );

export const uploadMediaSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z.string().trim().min(10, 'Arquivo de imagem vazio.'),
});

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type ToggleStatusDto = z.infer<typeof toggleStatusSchema>;
export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
export type CreateCollectionDto = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionDto = z.infer<typeof updateCollectionSchema>;
export type UploadMediaDto = z.infer<typeof uploadMediaSchema>;
