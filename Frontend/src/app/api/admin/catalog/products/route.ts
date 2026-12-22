import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { AdminCatalogProduct } from '@/features/catalog/types/catalog.types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const result = await executeAuthenticatedBackendRequest<{
      items: AdminCatalogProduct[];
    }>('/api/v1/admin/catalog/products', { method: 'GET' });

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
      { message: 'Não foi possível listar os produtos.' },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Corpo da requisição inválido.' },
      { status: 400 },
    );
  }

  try {
    const result = await executeAuthenticatedBackendRequest<{
      product: AdminCatalogProduct;
    }>('/api/v1/admin/catalog/products', {
      method: 'POST',
      body,
      timeoutMs: 8000,
    });

    const response = NextResponse.json(result.data, { status: 201 });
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
      { message: 'Não foi possível cadastrar o produto.' },
      { status: 502 },
    );
  }
}
