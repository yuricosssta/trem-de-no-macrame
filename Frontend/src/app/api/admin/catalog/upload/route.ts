import { NextResponse } from 'next/server';
import { setAuthCookies } from '@/lib/bff/auth-cookies';
import {
  BackendApiError,
  executeAuthenticatedBackendRequest,
} from '@/lib/bff/backend-client';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { message: 'Envie a imagem usando multipart/form-data.' },
      { status: 400 },
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { message: 'Selecione um arquivo de imagem.' },
      { status: 400 },
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { message: 'Formato não suportado. Use JPG, PNG ou WebP.' },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { message: 'A imagem deve ter até 5 MB.' },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const result = await executeAuthenticatedBackendRequest<{
      key: string;
      url: string;
      provider: 'r2' | 'noop';
    }>('/api/v1/admin/catalog/upload', {
      method: 'POST',
      timeoutMs: 15000,
      body: {
        fileName: file.name || 'peca.jpg',
        contentType: file.type,
        dataBase64: buffer.toString('base64'),
      },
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
      { message: 'Não foi possível enviar a imagem agora.' },
      { status: 502 },
    );
  }
}
