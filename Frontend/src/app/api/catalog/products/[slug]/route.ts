import { NextResponse } from 'next/server';
import { fetchProductBySlugServer } from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return NextResponse.json({ message: 'Slug inválido.' }, { status: 400 });
  }

  const product = await fetchProductBySlugServer(slug);
  if (!product) {
    return NextResponse.json(
      { message: 'Peça não encontrada.' },
      { status: 404 },
    );
  }

  return NextResponse.json(product);
}
