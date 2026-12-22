import { NextResponse } from 'next/server';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const cepParamSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .refine((value) => value.length === 8, 'CEP deve conter 8 dígitos.');

interface ViaCepResponse {
  erro?: boolean;
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ cep: string }> },
) {
  const { cep } = await context.params;
  const parsed = cepParamSchema.safeParse(cep);

  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'CEP inválido.' },
      { status: 400 },
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(
      `https://viacep.com.br/ws/${parsed.data}/json/`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { message: 'Não foi possível consultar o CEP no momento.' },
        { status: 502 },
      );
    }

    const data = (await response.json()) as ViaCepResponse;
    if (data.erro) {
      return NextResponse.json(
        { message: 'CEP não encontrado.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      zipCode: parsed.data,
      street: data.logradouro ?? '',
      neighborhood: data.bairro ?? '',
      city: data.localidade ?? '',
      state: (data.uf ?? '').toUpperCase(),
    });
  } catch {
    return NextResponse.json(
      { message: 'Tempo esgotado ao consultar o CEP. Preencha manualmente.' },
      { status: 504 },
    );
  } finally {
    clearTimeout(timer);
  }
}
