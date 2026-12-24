import { isValidCpf, normalizeCpf } from 'src/common/utils/cpf.util';

describe('cpf.util', () => {
  it('normaliza removendo pontuação', () => {
    expect(normalizeCpf('529.982.247-25')).toBe('52998224725');
  });

  it('valida CPFs reais e rejeita sequências repetidas ou dígitos inválidos', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224725')).toBe(true);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('529.982.247-24')).toBe(false);
    expect(isValidCpf('12345')).toBe(false);
  });
});
