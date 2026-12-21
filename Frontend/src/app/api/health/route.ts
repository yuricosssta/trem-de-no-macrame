import { NextResponse } from 'next/server';
import { fetchHealthServer } from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const health = await fetchHealthServer();
  return NextResponse.json(health, { status: 200 });
}
