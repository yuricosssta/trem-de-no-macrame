import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  getAppUrl,
  sanitizeNextPath,
  setOAuthStateCookie,
} from '@/lib/bff/auth-cookies';

export const dynamic = 'force-dynamic';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';
  const nextPath = sanitizeNextPath(
    request.nextUrl.searchParams.get('next'),
    '',
  );

  const appUrl = getAppUrl(request.nextUrl.origin);

  if (!clientId || !clientSecret) {
    const fallbackUrl = new URL('/entrar', appUrl);
    fallbackUrl.searchParams.set('erro', 'google_nao_configurado');
    if (nextPath) fallbackUrl.searchParams.set('next', nextPath);
    return NextResponse.redirect(fallbackUrl);
  }

  const state = randomBytes(24).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256')
    .update(codeVerifier, 'utf8')
    .digest('base64url');

  const redirectUri = `${appUrl}/api/auth/google/callback`;
  const authUrl = new URL(GOOGLE_AUTH_ENDPOINT);
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  const statePayload = Buffer.from(
    JSON.stringify({ state, codeVerifier, nextPath }),
    'utf8',
  ).toString('base64url');

  const response = NextResponse.redirect(authUrl);
  setOAuthStateCookie(response, statePayload);
  return response;
}
