import 'server-only';
import type { NextResponse } from 'next/server';
import type { AuthTokensPayload } from '@/features/auth/types/auth.types';

export const SESSION_COOKIE_NAME = 'tremdeno_session';
export const REFRESH_COOKIE_NAME = 'tremdeno_refresh';
export const OAUTH_STATE_COOKIE_NAME = 'tremdeno_oauth_state';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export function getAppUrl(fallbackOrigin?: string): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  if (fallbackOrigin) {
    return fallbackOrigin
      .replace(/\/\/0\.0\.0\.0(?=[:/]|$)/, '//localhost')
      .replace(/\/$/, '');
  }
  return 'http://localhost:3000';
}

export function sanitizeNextPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

export function setAuthCookies(
  response: NextResponse,
  tokens: Pick<AuthTokensPayload, 'accessToken' | 'refreshToken' | 'expiresIn' | 'refreshExpiresIn'>,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, tokens.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/',
    maxAge: tokens.expiresIn,
  });

  response.cookies.set(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/',
    maxAge: tokens.refreshExpiresIn,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/',
    maxAge: 0,
  });

  response.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/',
    maxAge: 0,
  });
}

export function setOAuthStateCookie(response: NextResponse, encodedPayload: string): void {
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, encodedPayload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/api/auth/google',
    maxAge: 600,
  });
}

export function clearOAuthStateCookie(response: NextResponse): void {
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/api/auth/google',
    maxAge: 0,
  });
}
