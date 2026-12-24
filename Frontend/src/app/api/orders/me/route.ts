import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { Order } from '@/features/orders/types/order.types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const result = await executeAuthenticatedBackendRequest<{ items: Order[] }>(
      '/api/v1/orders/me',
      { method: 'GET' },
    );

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
      { message: 'Não foi possível carregar seus pedidos.' },
      { status: 502 },
    );
  }
}
