import { Precision } from 'src/common/utils/precision.util';

describe('Precision', () => {
  it('mitiga erros clássicos de ponto flutuante em soma monetária', () => {
    expect(Precision.add(0.1, 0.2)).toBe(0.3);
  });

  it('arredonda corretamente valores monetários e subtrações', () => {
    expect(Precision.subtract(189.0, 59.9)).toBe(129.1);
    expect(Precision.multiply(19.99, 3)).toBe(59.97);
    expect(Precision.divide(100, 3)).toBe(33.33);
  });

  it('converte entre reais e centavos com segurança', () => {
    expect(Precision.toCents(115.0)).toBe(11500);
    expect(Precision.fromCents(8400)).toBe(84);
  });

  it('lança erro ao dividir por zero', () => {
    expect(() => Precision.divide(10, 0)).toThrow(RangeError);
  });
});
