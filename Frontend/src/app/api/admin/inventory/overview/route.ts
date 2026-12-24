import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { InventoryOverviewResponse } from '@/features/inventory/types/inventory.types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const threshold = request.nextUrl.searchParams.get('threshold') ?? '2';

  try {
    const result =
      await executeAuthenticatedBackendRequest<InventoryOverviewResponse>(
        `/api/v1/admin/inventory/overview?threshold=${encodeURIComponent(threshold)}`,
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
      { message: 'Não foi possível carregar o resumo de estoque.' },
      { status: 502 },
    );
  }
}
