import { NextResponse } from 'next/server';
import { z } from 'zod';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { InternalUserListItem } from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

const createInternalUserSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome completo.').max(120),
  email: z.string().trim().email('Informe um e-mail válido.'),
  role: z.enum(['ADMIN', 'CATALOG', 'SALES', 'FINANCE']),
});

export async function GET() {
  try {
    const result = await executeAuthenticatedBackendRequest<{
      items: InternalUserListItem[];
    }>('/api/v1/admin/users', { method: 'GET' });

    const response = NextResponse.json(result.data);
    if (result.refreshedTokens) {
      setAuthCookies(response, result.refreshedTokens);
    }
    return response;
  } catch (error) {
    if (error instanceof BackendApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { message: 'Não foi possível listar usuários internos.' },
      { status: 502 },
    );
  }
}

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

  const parsed = createInternalUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Dados inválidos.' },
      { status: 400 },
    );
  }

  try {
    const result = await executeAuthenticatedBackendRequest<{
      user: InternalUserListItem;
      promotedFromCustomer: boolean;
      inviteSent: boolean;
    }>('/api/v1/admin/users', {
      method: 'POST',
      body: parsed.data,
    });

    const response = NextResponse.json(result.data, { status: 201 });
    if (result.refreshedTokens) {
      setAuthCookies(response, result.refreshedTokens);
    }
    return response;
  } catch (error) {
    if (error instanceof BackendApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { message: 'Não foi possível cadastrar o usuário interno.' },
      { status: 502 },
    );
  }
}
