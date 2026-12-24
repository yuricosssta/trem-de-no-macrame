import { createHmac, timingSafeEqual } from 'node:crypto';

export interface IJwtOptions {
  issuer?: string;
  audience?: string;
}

interface IJwtHeader {
  alg: string;
  typ?: string;
}

interface IJwtClaims {
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string | string[];
  [key: string]: unknown;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecodeJson<T>(segment: string): T {
  const raw = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(raw) as T;
}

function signSegment(signingInput: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(signingInput, 'utf8').digest();
}

export function signJwt<TPayload extends Record<string, unknown>>(
  payload: TPayload,
  secret: string,
  expiresInSeconds: number,
  options?: IJwtOptions,
): string {
  if (!secret || secret.length < 16) {
    throw new Error('Segredo JWT inválido.');
  }

  const now = Math.floor(Date.now() / 1000);
  const header: IJwtHeader = { alg: 'HS256', typ: 'JWT' };
  const claims: IJwtClaims = {
    ...payload,
    iat: now,
    exp: now + Math.floor(expiresInSeconds),
  };

  if (options?.issuer) {
    claims.iss = options.issuer;
  }
  if (options?.audience) {
    claims.aud = options.audience;
  }

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(claims));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = signSegment(signingInput, secret).toString('base64url');

  return `${signingInput}.${signature}`;
}

export function verifyJwt<TPayload>(
  token: string,
  secret: string,
  options?: IJwtOptions,
): TPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Token JWT malformado.');
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    throw new Error('Token JWT malformado.');
  }

  let header: IJwtHeader;
  let claims: IJwtClaims;
  try {
    header = base64UrlDecodeJson<IJwtHeader>(encodedHeader);
    claims = base64UrlDecodeJson<IJwtClaims>(encodedPayload);
  } catch {
    throw new Error('Conteúdo do token JWT inválido.');
  }

  if (header.alg !== 'HS256') {
    throw new Error('Algoritmo JWT não suportado.');
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSignature = signSegment(signingInput, secret);
  const providedSignature = Buffer.from(encodedSignature, 'base64url');

  if (
    expectedSignature.length !== providedSignature.length ||
    !timingSafeEqual(expectedSignature, providedSignature)
  ) {
    throw new Error('Assinatura JWT inválida.');
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== 'number' || claims.exp <= now) {
    throw new Error('Token JWT expirado.');
  }

  if (options?.issuer && claims.iss !== options.issuer) {
    throw new Error('Emissor JWT inválido.');
  }

  if (options?.audience) {
    const audMatches = Array.isArray(claims.aud)
      ? claims.aud.includes(options.audience)
      : claims.aud === options.audience;
    if (!audMatches) {
      throw new Error('Audiência JWT inválida.');
    }
  }

  return claims as TPayload;
}
