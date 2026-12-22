import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { AdminOrder } from '@/features/orders/types/order.types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Corpo da requisição inválido.' },
      { status: 400 },
    );
  }

  try {
    const result = await executeAuthenticatedBackendRequest<{
      order: AdminOrder;
    }>('/api/v1/admin/orders/manual', {
      method: 'POST',
      body,
      timeoutMs: 8000,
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
      { message: 'Não foi possível registrar a venda manual.' },
      { status: 502 },
    );
  }
}
