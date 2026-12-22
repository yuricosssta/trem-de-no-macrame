import { NextResponse } from 'next/server';
import { z } from 'zod';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { CatalogCollection } from '@/features/catalog/types/catalog.types';

export const dynamic = 'force-dynamic';

const statusSchema = z.object({ isActive: z.boolean() });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return NextResponse.json({ message: 'ID inválido.' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Corpo da requisição inválido.' },
      { status: 400 },
    );
  }

  const parsed = statusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Informe o status desejado.' },
      { status: 400 },
    );
  }

  try {
    const result = await executeAuthenticatedBackendRequest<{
      collection: CatalogCollection;
    }>(`/api/v1/admin/catalog/collections/${id}/status`, {
      method: 'PATCH',
      body: parsed.data,
    });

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
      { message: 'Não foi possível alterar o status da coleção.' },
      { status: 502 },
    );
  }
}
