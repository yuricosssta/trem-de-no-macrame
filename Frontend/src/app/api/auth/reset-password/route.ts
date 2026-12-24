import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  BackendApiError,
  backendRequest,
} from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, 'Token de redefinição inválido.'),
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

  const parsed = resetPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Dados inválidos.' },
      { status: 400 },
    );
  }

  try {
    const result = await backendRequest<{ message: string }>(
      '/api/v1/auth/reset-password',
      {
        method: 'POST',
        body: parsed.data,
      },
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BackendApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { message: 'Não foi possível redefinir a senha.' },
      { status: 502 },
    );
  }
}
