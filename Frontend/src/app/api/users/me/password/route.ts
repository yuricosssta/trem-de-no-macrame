import { NextResponse } from 'next/server';
import { z } from 'zod';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { AuthTokensPayload } from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

const setPasswordBodySchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, 'A nova senha deve ter pelo menos 8 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Corpo da requisição inválido.' },
      { status: 400 },
    );
  }

  const parsed = setPasswordBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Senha inválida.' },
      { status: 400 },
    );
  }

  try {
    const result = await executeAuthenticatedBackendRequest<AuthTokensPayload>(
      '/api/v1/users/me/password',
      {
        method: 'POST',
        body: parsed.data,
      },
    );

    const response = NextResponse.json({
      success: true,
      user: result.data.user,
    });
    setAuthCookies(response, result.data);
    return response;
  } catch (error) {
    if (error instanceof BackendApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { message: 'Não foi possível salvar a senha.' },
      { status: 502 },
    );
  }
}
