import { NextResponse } from 'next/server';
import { clearAuthCookies } from '@/lib/bff/auth-cookies';
import { executeAuthenticatedBackendRequest } from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    await executeAuthenticatedBackendRequest<{ success: true }>(
      '/api/v1/auth/logout',
      { method: 'POST' },
    );
  } catch {
    // mesmo em caso de token já expirado/backend offline, limpa cookies locais
  }

  const response = NextResponse.json({ success: true });
  clearAuthCookies(response);
  return response;
}
