import {
  decryptField,
  decryptJson,
  encryptField,
  encryptJson,
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from 'src/common/utils/crypto.util';

const TEST_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const OTHER_KEY =
  'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

describe('crypto.util', () => {
  it('cifra e decifra campos de texto com AES-256-GCM e IV aleatório', () => {
    const plaintext = '12345678909';
    const c1 = encryptField(plaintext, TEST_KEY);
    const c2 = encryptField(plaintext, TEST_KEY);

    expect(c1).toMatch(/^v1:/);
    expect(c1).not.toBe(c2);
    expect(decryptField(c1, TEST_KEY)).toBe(plaintext);
    expect(decryptField(c2, TEST_KEY)).toBe(plaintext);
  });

  it('rejeita decifragem com chave errada ou payload adulterado', () => {
    const encrypted = encryptField('dado-sensivel', TEST_KEY);
    expect(() => decryptField(encrypted, OTHER_KEY)).toThrow();

    const parts = encrypted.split(':');
    parts[3] = Buffer.from('adulterado').toString('base64');
    expect(() => decryptField(parts.join(':'), TEST_KEY)).toThrow();
  });

  it('cifra e decifra objetos JSON (endereço)', () => {
    const address = {
      zipCode: '36400000',
      street: 'Rua das Flores',
      number: '123',
      neighborhood: 'Centro',
      city: 'Conselheiro Lafaiete',
      state: 'MG',
    };
    const encrypted = encryptJson(address, TEST_KEY);
    expect(encrypted).not.toContain('Conselheiro Lafaiete');
    expect(decryptJson(encrypted, TEST_KEY)).toEqual(address);
  });

  it('gera e valida hash de senha com scrypt', async () => {
    const hash = await hashPassword('segredo-forte-123');
    expect(hash).toMatch(/^scrypt\$/);
    await expect(verifyPassword('segredo-forte-123', hash)).resolves.toBe(true);
    await expect(verifyPassword('senha-errada', hash)).resolves.toBe(false);
    await expect(verifyPassword('segredo-forte-123', 'invalido')).resolves.toBe(
      false,
    );
  });

  it('gera tokens opacos e hashes determinísticos SHA-256', () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();
    expect(t1).not.toBe(t2);
    expect(hashOpaqueToken(t1)).toBe(hashOpaqueToken(t1));
    expect(hashOpaqueToken(t1)).not.toBe(hashOpaqueToken(t2));
  });
});
