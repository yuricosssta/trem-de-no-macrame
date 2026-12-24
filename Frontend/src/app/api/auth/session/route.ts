import { NextResponse } from 'next/server';
import {
  clearAuthCookies,
  setAuthCookies,
} from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { AuthUser } from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const result = await executeAuthenticatedBackendRequest<{ user: AuthUser }>(
      '/api/v1/auth/me',
      { method: 'GET' },
    );

    const response = NextResponse.json(
      {
        authenticated: true,
        user: result.data.user,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
      },
    );

    if (result.refreshedTokens) {
      setAuthCookies(response, result.refreshedTokens);
    }

    return response;
  } catch (error) {
    const response = NextResponse.json(
      {
        authenticated: false,
        user: null,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
      },
    );

    if (error instanceof BackendApiError && error.status === 401) {
      clearAuthCookies(response);
    }

    return response;
  }
}
