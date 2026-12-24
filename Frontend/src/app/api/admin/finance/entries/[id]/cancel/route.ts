import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { FinanceEntry } from '@/features/finance/types/finance.types';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return NextResponse.json({ message: 'ID inválido.' }, { status: 400 });
  }

  let body: unknown = { reason: 'Estornado manualmente' };
  try {
    body = await request.json();
  } catch {
    // mantém motivo padrão
  }

  try {
    const result = await executeAuthenticatedBackendRequest<{
      entry: FinanceEntry;
    }>(`/api/v1/admin/finance/entries/${id}/cancel`, { method: 'PATCH', body });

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
      { message: 'Não foi possível estornar o lançamento.' },
      { status: 502 },
    );
  }
}
