import { createPublicKey, verify as cryptoVerify } from 'node:crypto';
import type { JsonWebKey } from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IGoogleIdentity,
  IGoogleTokenVerifier,
} from 'src/modules/auth/interfaces/auth.interface';

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const VALID_ISSUERS = new Set([
  'https://accounts.google.com',
  'accounts.google.com',
]);

interface IGoogleJwtHeader {
  alg?: string;
  kid?: string;
}

interface IGoogleJwtPayload {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  picture?: string;
  exp?: number;
}

interface IGoogleJwk extends JsonWebKey {
  kid?: string;
  kty?: string;
  alg?: string;
  use?: string;
}

interface IGoogleJwksResponse {
  keys?: IGoogleJwk[];
}

@Injectable()
export class GoogleTokenVerifier implements IGoogleTokenVerifier {
  private readonly clientId: string;
  private cachedKeys: IGoogleJwk[] = [];
  private cacheExpiresAt = 0;

  constructor(private readonly configService: ConfigService) {
    this.clientId = (
      this.configService.get<string>('GOOGLE_CLIENT_ID') ?? ''
    ).trim();
  }

  private async fetchJwks(forceRefresh = false): Promise<IGoogleJwk[]> {
    const now = Date.now();
    if (!forceRefresh && this.cachedKeys.length > 0 && now < this.cacheExpiresAt) {
      return this.cachedKeys;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(GOOGLE_JWKS_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new UnauthorizedException(
          'Não foi possível validar as chaves públicas do Google.',
        );
      }

      const body = (await response.json()) as IGoogleJwksResponse;
      if (!Array.isArray(body.keys) || body.keys.length === 0) {
        throw new UnauthorizedException('Chaves públicas do Google inválidas.');
      }

      const cacheControl = response.headers.get('cache-control') ?? '';
      const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
      const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

      this.cachedKeys = body.keys;
      this.cacheExpiresAt = Date.now() + Math.max(60, maxAgeSeconds) * 1000;
      return this.cachedKeys;
    } finally {
      clearTimeout(timer);
    }
  }

  private async getSigningKey(kid: string): Promise<IGoogleJwk> {
    let keys = await this.fetchJwks(false);
    let found = keys.find((key) => key.kid === kid);

    if (!found) {
      keys = await this.fetchJwks(true);
      found = keys.find((key) => key.kid === kid);
    }

    if (!found) {
      throw new UnauthorizedException(
        'Chave de assinatura do token Google não encontrada.',
      );
    }

    return found;
  }

  async verifyIdToken(idToken: string): Promise<IGoogleIdentity> {
    if (!this.clientId) {
      throw new ServiceUnavailableException(
        'Login com Google não configurado no servidor (GOOGLE_CLIENT_ID ausente).',
      );
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Token Google malformado.');
    }

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    let header: IGoogleJwtHeader;
    let payload: IGoogleJwtPayload;

    try {
      header = JSON.parse(
        Buffer.from(encodedHeader, 'base64url').toString('utf8'),
      ) as IGoogleJwtHeader;
      payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as IGoogleJwtPayload;
    } catch {
      throw new UnauthorizedException('Conteúdo do token Google inválido.');
    }

    if (header.alg !== 'RS256' || !header.kid) {
      throw new UnauthorizedException('Assinatura do token Google inválida.');
    }

    const jwk = await this.getSigningKey(header.kid);
    const publicKey = createPublicKey({
      key: jwk,
      format: 'jwk',
    });

    const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`, 'utf8');
    const signature = Buffer.from(encodedSignature, 'base64url');
    const isSignatureValid = cryptoVerify(
      'RSA-SHA256',
      signingInput,
      publicKey,
      signature,
    );

    if (!isSignatureValid) {
      throw new UnauthorizedException('Falha ao verificar assinatura do Google.');
    }

    if (!payload.iss || !VALID_ISSUERS.has(payload.iss)) {
      throw new UnauthorizedException('Emissor do token Google inválido.');
    }

    if (payload.aud !== this.clientId) {
      throw new UnauthorizedException('Audiência do token Google inválida.');
    }

    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) {
      throw new UnauthorizedException('Token Google expirado.');
    }

    const emailVerified =
      payload.email_verified === true || payload.email_verified === 'true';
    if (!emailVerified || !payload.email || !payload.sub) {
      throw new UnauthorizedException(
        'A conta Google precisa ter um e-mail verificado.',
      );
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    return {
      googleId: payload.sub,
      email: normalizedEmail,
      name: (payload.name ?? normalizedEmail.split('@')[0]).trim(),
      avatarUrl: payload.picture,
      emailVerified: true,
    };
  }
}
