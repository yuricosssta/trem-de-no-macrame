import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const result = await executeAuthenticatedBackendRequest<{
      expiredCount: number;
      codes: string[];
    }>('/api/v1/admin/orders/expire-reservations', { method: 'POST' });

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
      { message: 'Não foi possível expirar reservas vencidas.' },
      { status: 502 },
    );
  }
}
