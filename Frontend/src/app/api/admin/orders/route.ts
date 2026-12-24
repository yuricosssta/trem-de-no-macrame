import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { AdminOrdersResponse } from '@/features/orders/types/order.types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.toString();
  const suffix = search ? `?${search}` : '';

  try {
    const result =
      await executeAuthenticatedBackendRequest<AdminOrdersResponse>(
        `/api/v1/admin/orders${suffix}`,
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
      { message: 'Não foi possível carregar os pedidos.' },
      { status: 502 },
    );
  }
}
