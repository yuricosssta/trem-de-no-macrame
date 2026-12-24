import { NextResponse } from 'next/server';
import { z } from 'zod';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';
import type { UserProfile } from '@/features/auth/types/auth.types';

export const dynamic = 'force-dynamic';

const addressSchema = z.object({
  zipCode: z.string().trim().min(8).max(10),
  street: z.string().trim().min(2).max(140),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(80).optional().default(''),
  neighborhood: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(2),
});

const updateProfileBodySchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome completo.').max(120).optional(),
  phone: z.union([z.string().trim().max(20), z.null()]).optional(),
  cpf: z.union([z.string().trim().max(20), z.null()]).optional(),
  preferredFulfillment: z
    .enum(['pickup_lafaiete', 'pickup_congonhas', 'shipping'])
    .optional(),
  address: z.union([addressSchema, z.null()]).optional(),
});

export async function GET() {
  try {
    const result = await executeAuthenticatedBackendRequest<UserProfile>(
      '/api/v1/users/me/profile',
      { method: 'GET' },
    );

    const response = NextResponse.json(result.data, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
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
      { message: 'Não foi possível carregar os dados cadastrais.' },
      { status: 502 },
    );
  }
}

export async function PATCH(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Corpo da requisição inválido.' },
      { status: 400 },
    );
  }

  const parsed = updateProfileBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Dados inválidos.' },
      { status: 400 },
    );
  }

  try {
    const result = await executeAuthenticatedBackendRequest<UserProfile>(
      '/api/v1/users/me/profile',
      {
        method: 'PATCH',
        body: parsed.data,
      },
    );

    const response = NextResponse.json(result.data, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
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
      { message: 'Não foi possível atualizar os dados cadastrais.' },
      { status: 502 },
    );
  }
}
