import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { AdminTaxonomyResponse } from '@/features/catalog/types/catalog.types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const result =
      await executeAuthenticatedBackendRequest<AdminTaxonomyResponse>(
        '/api/v1/admin/catalog/taxonomy',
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
      { message: 'Não foi possível carregar categorias e coleções.' },
      { status: 502 },
    );
  }
}
