import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchFeaturedCatalogServer } from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  category: z.enum(['decoracao', 'mesa-posta', 'bolsas']).optional(),
});

export async function GET(request: NextRequest) {
  const categoryParam =
    request.nextUrl.searchParams.get('category') ?? undefined;
  const parsed = querySchema.safeParse({ category: categoryParam });

  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Parâmetro de categoria inválido.' },
      { status: 400 },
    );
  }

  const data = await fetchFeaturedCatalogServer(parsed.data.category);
  return NextResponse.json(data, { status: 200 });
}
