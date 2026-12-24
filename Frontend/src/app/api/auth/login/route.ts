import { NextResponse } from 'next/server';
import { z } from 'zod';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  backendRequest,
} from '@/lib/bff/backend-client';
import type { AuthTokensPayload } from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

const loginBodySchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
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

  const parsed = loginBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Dados inválidos.' },
      { status: 400 },
    );
  }

  try {
    const authPayload = await backendRequest<AuthTokensPayload>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: parsed.data,
      },
    );

    const response = NextResponse.json({
      authenticated: true,
      user: authPayload.user,
    });
    setAuthCookies(response, authPayload);
    return response;
  } catch (error) {
    if (error instanceof BackendApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { message: 'Não foi possível conectar ao servidor de autenticação.' },
      { status: 502 },
    );
  }
}
