import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('tremdeno_session')?.value;

  if (!token) {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
      },
      { status: 200 },
    );
  }

  // Estrutura base: validação JWT junto ao Backend será conectada no módulo Auth.
  return NextResponse.json(
    {
      authenticated: false,
      user: null,
      message: 'Sessão pendente de integração com o módulo Auth do Backend.',
    },
    { status: 200 },
  );
}
