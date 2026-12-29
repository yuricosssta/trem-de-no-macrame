import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SESSION_COOKIE_NAME = 'tremdeno_session';
const REFRESH_COOKIE_NAME = 'tremdeno_refresh';

export function proxy(request: NextRequest) {
  const hasSessionCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value,
  );
  const hasRefreshCookie = Boolean(
    request.cookies.get(REFRESH_COOKIE_NAME)?.value,
  );

  if (!hasSessionCookie && !hasRefreshCookie) {
    const loginUrl = new URL('/entrar', request.url);
    const nextPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set('next', nextPath);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/conta/:path*', '/revisao/:path*'],
};
