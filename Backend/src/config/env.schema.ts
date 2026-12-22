import { z } from 'zod';

const DEFAULT_JWT_SECRET = 'dev-change-me-trem-de-no-secret-min-32-chars';
const DEFAULT_DATA_ENCRYPTION_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),
    FRONTEND_URL: z.string().default('http://localhost:3000'),
    MONGODB_URI: z.string().optional().default(''),
    JWT_SECRET: z
      .string()
      .min(16, 'JWT_SECRET deve ter ao menos 16 caracteres')
      .default(DEFAULT_JWT_SECRET),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
    DATA_ENCRYPTION_KEY: z
      .string()
      .regex(
        /^[0-9a-fA-F]{64}$/,
        'DATA_ENCRYPTION_KEY deve conter 64 caracteres hexadecimais (32 bytes)',
      )
      .default(DEFAULT_DATA_ENCRYPTION_KEY),
    ADMIN_EMAILS: z.string().optional().default(''),
    GOOGLE_CLIENT_ID: z.string().optional().default(''),
    ORDER_RESERVATION_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    R2_ACCOUNT_ID: z.string().optional().default(''),
    R2_ACCESS_KEY_ID: z.string().optional().default(''),
    R2_SECRET_ACCESS_KEY: z.string().optional().default(''),
    R2_BUCKET_NAME: z.string().optional().default(''),
    R2_PUBLIC_URL: z.string().optional().default(''),
    RESEND_API_KEY: z.string().optional().default(''),
    RESEND_FROM_EMAIL: z
      .string()
      .optional()
      .default('no-reply@tremdeno.com.br'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'production') {
      return;
    }

    if (data.JWT_SECRET === DEFAULT_JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET padrão de desenvolvimento não é permitido em produção.',
      });
    }

    if (data.DATA_ENCRYPTION_KEY === DEFAULT_DATA_ENCRYPTION_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATA_ENCRYPTION_KEY'],
        message:
          'DATA_ENCRYPTION_KEY padrão de desenvolvimento não é permitida em produção.',
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Variáveis de ambiente inválidas: ${details}`);
  }
  return parsed.data;
}
