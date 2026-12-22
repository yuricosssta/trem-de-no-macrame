import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  clearAuthCookies,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  backendRequest,
} from '@/lib/bff/backend-client';
import type { AuthTokensPayload } from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (!refreshToken) {
    const response = NextResponse.json(
      { authenticated: false, user: null },
      { status: 401 },
    );
    clearAuthCookies(response);
    return response;
  }

  try {
    const tokens = await backendRequest<AuthTokensPayload>(
      '/api/v1/auth/refresh',
      {
        method: 'POST',
        body: { refreshToken },
      },
    );

    const response = NextResponse.json({
      authenticated: true,
      user: tokens.user,
    });
    setAuthCookies(response, tokens);
    return response;
  } catch (error) {
    const status = error instanceof BackendApiError ? error.status : 401;
    const response = NextResponse.json(
      { authenticated: false, user: null },
      { status },
    );
    clearAuthCookies(response);
    return response;
  }
}
