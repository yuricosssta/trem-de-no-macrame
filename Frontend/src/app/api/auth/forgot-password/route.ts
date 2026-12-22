import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  BackendApiError,
  backendRequest,
} from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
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

  const parsed = forgotPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'E-mail inválido.' },
      { status: 400 },
    );
  }

  try {
    const result = await backendRequest<{ message: string }>(
      '/api/v1/auth/forgot-password',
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
      { message: 'Não foi possível solicitar a redefinição de senha.' },
      { status: 502 },
    );
  }
}
