import { signJwt, verifyJwt } from 'src/common/utils/jwt.util';

const SECRET = 'unit-test-jwt-secret-min-32-characters-long';

describe('jwt.util', () => {
  it('assina e valida JWT HS256 com issuer e audience', () => {
    const token = signJwt(
      { sub: 'u1', role: 'CUSTOMER', tokenVersion: 0, type: 'access' },
      SECRET,
      60,
      { issuer: 'trem-de-no-api', audience: 'trem-de-no-app' },
    );

    const payload = verifyJwt<{ sub: string; role: string }>(token, SECRET, {
      issuer: 'trem-de-no-api',
      audience: 'trem-de-no-app',
    });

    expect(payload.sub).toBe('u1');
    expect(payload.role).toBe('CUSTOMER');
  });

  it('rejeita token expirado, adulterado ou com audience errada', () => {
    const expired = signJwt({ sub: 'u1' }, SECRET, -10, {
      issuer: 'trem-de-no-api',
      audience: 'trem-de-no-app',
    });
    expect(() => verifyJwt(expired, SECRET)).toThrow('expirado');

    const valid = signJwt({ sub: 'u1' }, SECRET, 60, {
      issuer: 'trem-de-no-api',
      audience: 'trem-de-no-app',
    });
    expect(() =>
      verifyJwt(valid, 'another-secret-with-more-than-16-chars'),
    ).toThrow('Assinatura');
    expect(() => verifyJwt(valid, SECRET, { audience: 'outra' })).toThrow(
      'Audiência',
    );
  });
});
