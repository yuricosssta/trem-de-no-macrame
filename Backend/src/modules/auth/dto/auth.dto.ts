import { z } from 'zod';
import { isValidCpf, normalizeCpf } from 'src/common/utils/cpf.util';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const googleAuthSchema = z.object({
  idToken: z.string().trim().min(20, 'Token do Google inválido.'),
});

export const emailLoginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').toLowerCase(),
  password: z.string().min(1, 'Informe sua senha.'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(20, 'Refresh token inválido.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, 'Token de redefinição inválido.'),
  newPassword: z
    .string()
    .min(8, 'A nova senha deve ter pelo menos 8 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
});

export const addressSchema = z.object({
  zipCode: z
    .string()
    .transform((val) => val.replace(/\D/g, ''))
    .refine((val) => val.length === 8, 'CEP deve ter 8 dígitos.'),
  street: z.string().trim().min(2, 'Informe a rua.').max(140),
  number: z.string().trim().min(1, 'Informe o número.').max(20),
  complement: z.string().trim().max(80).optional().default(''),
  neighborhood: z.string().trim().min(2, 'Informe o bairro.').max(80),
  city: z.string().trim().min(2, 'Informe a cidade.').max(80),
  state: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => /^[A-Z]{2}$/.test(val), 'UF deve conter 2 letras.'),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe seu nome completo.')
    .max(120, 'Nome muito longo.')
    .optional(),
  phone: z
    .union([
      z
        .string()
        .trim()
        .transform((val) => val.replace(/\D/g, ''))
        .refine(
          (val) => val.length === 0 || (val.length >= 10 && val.length <= 13),
          'Telefone/WhatsApp deve ter entre 10 e 13 dígitos.',
        ),
      z.null(),
    ])
    .optional(),
  cpf: z
    .union([
      z
        .string()
        .trim()
        .transform((val) => normalizeCpf(val))
        .refine(
          (val) => val.length === 0 || isValidCpf(val),
          'CPF inválido.',
        ),
      z.null(),
    ])
    .optional(),
  preferredFulfillment: z
    .enum(['pickup_lafaiete', 'pickup_congonhas', 'shipping'])
    .optional(),
  address: z.union([addressSchema, z.null()]).optional(),
});

export const setPasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, 'A nova senha deve ter pelo menos 8 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
});

export const internalRoleSchema = z.enum([
  'ADMIN',
  'CATALOG',
  'SALES',
  'FINANCE',
]);

export const createInternalUserSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome completo.').max(120),
  email: z.string().trim().email('Informe um e-mail válido.').toLowerCase(),
  role: internalRoleSchema,
});

export const updateInternalUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome completo.').max(120).optional(),
    role: internalRoleSchema.optional(),
  })
  .refine(
    (data) => data.name !== undefined || data.role !== undefined,
    'Informe ao menos um campo para atualizar.',
  );

export const updateInternalUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const userIdParamSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, 'ID de usuário inválido.');

export type GoogleAuthDto = z.infer<typeof googleAuthSchema>;
export type EmailLoginDto = z.infer<typeof emailLoginSchema>;
export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
export type SetPasswordDto = z.infer<typeof setPasswordSchema>;
export type CreateInternalUserDto = z.infer<typeof createInternalUserSchema>;
export type UpdateInternalUserDto = z.infer<typeof updateInternalUserSchema>;
export type UpdateInternalUserStatusDto = z.infer<
  typeof updateInternalUserStatusSchema
>;
