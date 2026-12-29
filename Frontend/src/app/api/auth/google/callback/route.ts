import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  clearOAuthStateCookie,
  getAppUrl,
  OAUTH_STATE_COOKIE_NAME,
  sanitizeNextPath,
  setAuthCookies,
} from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  backendRequest,
} from '@/lib/bff/backend-client';
import {
  type AuthTokensPayload,
  isInternalRole,
} from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  nextPath?: string;
}

interface GoogleTokenResponse {
  id_token?: string;
}

function redirectWithError(
  appUrl: string,
  errorCode: string,
  nextPath?: string,
): NextResponse {
  const target = new URL('/entrar', appUrl);
  target.searchParams.set('erro', errorCode);
  if (nextPath) target.searchParams.set('next', nextPath);
  const response = NextResponse.redirect(target);
  clearOAuthStateCookie(response);
  return response;
}

export async function GET(request: NextRequest) {
  const appUrl = getAppUrl(request.nextUrl.origin);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';

  if (!clientId || !clientSecret) {
    return redirectWithError(appUrl, 'google_nao_configurado');
  }

  const oauthError = request.nextUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithError(appUrl, 'google_cancelado');
  }

  const code = request.nextUrl.searchParams.get('code');
  const returnedState = request.nextUrl.searchParams.get('state');
  const rawStateCookie = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  if (!code || !returnedState || !rawStateCookie) {
    return redirectWithError(appUrl, 'google_estado_invalido');
  }

  let parsedState: OAuthStatePayload;
  try {
    parsedState = JSON.parse(
      Buffer.from(rawStateCookie, 'base64url').toString('utf8'),
    ) as OAuthStatePayload;
  } catch {
    return redirectWithError(appUrl, 'google_estado_invalido');
  }

  if (!parsedState.state || parsedState.state !== returnedState) {
    return redirectWithError(appUrl, 'google_estado_invalido');
  }

  const nextPath = sanitizeNextPath(parsedState.nextPath, '');
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  let googleIdToken: string | undefined;
  try {
    const tokenParams = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      code_verifier: parsedState.codeVerifier,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    });

    const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: tokenParams.toString(),
      cache: 'no-store',
    });

    if (!tokenRes.ok) {
      return redirectWithError(appUrl, 'google_troca_falhou', nextPath);
    }

    const tokenBody = (await tokenRes.json()) as GoogleTokenResponse;
    googleIdToken = tokenBody.id_token;
  } catch {
    return redirectWithError(appUrl, 'google_troca_falhou', nextPath);
  }

  if (!googleIdToken) {
    return redirectWithError(appUrl, 'google_token_ausente', nextPath);
  }

  try {
    const authPayload = await backendRequest<AuthTokensPayload>(
      '/api/v1/auth/google',
      {
        method: 'POST',
        body: { idToken: googleIdToken },
        timeoutMs: 8000,
      },
    );

    const userIsInternal = isInternalRole(authPayload.user.role);
    const defaultDestination = userIsInternal ? '/admin' : '/conta';
    const intendedDestination =
      nextPath && (!nextPath.startsWith('/admin') || userIsInternal)
        ? nextPath
        : defaultDestination;

    const goingToReview = intendedDestination.startsWith('/revisao');
    const needsOnboarding =
      !userIsInternal &&
      !goingToReview &&
      !authPayload.user.profileCompletion?.hasBasicInfo &&
      (Boolean(authPayload.isNewUser) ||
        intendedDestination.includes('sacola=1'));

    const destination = needsOnboarding
      ? `/conta/dados?onboarding=1&next=${encodeURIComponent(intendedDestination)}`
      : intendedDestination;

    const response = NextResponse.redirect(new URL(destination, appUrl));
    clearOAuthStateCookie(response);
    setAuthCookies(response, authPayload);
    return response;
  } catch (error) {
    if (error instanceof BackendApiError) {
      if (error.status === 403) {
        return redirectWithError(appUrl, 'conta_inativa', nextPath);
      }
      if (error.status === 503) {
        return redirectWithError(appUrl, 'banco_indisponivel', nextPath);
      }
    }
    return redirectWithError(appUrl, 'autenticacao_falhou', nextPath);
  }
}
