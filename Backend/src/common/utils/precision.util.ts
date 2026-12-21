/**
 * Utilitário obrigatório para mitigação de erros de ponto flutuante
 * em cálculos monetários (BRL) e de estoque.
 */
export class Precision {
  private static readonly DEFAULT_DECIMALS = 2;

  static round(value: number, decimals: number = Precision.DEFAULT_DECIMALS): number {
    if (!Number.isFinite(value)) {
      throw new RangeError(`Valor inválido para arredondamento: ${value}`);
    }
    const factor = 10 ** decimals;
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  static add(a: number, b: number, decimals: number = Precision.DEFAULT_DECIMALS): number {
    const factor = 10 ** decimals;
    return Precision.round((Math.round(a * factor) + Math.round(b * factor)) / factor, decimals);
  }

  static subtract(a: number, b: number, decimals: number = Precision.DEFAULT_DECIMALS): number {
    const factor = 10 ** decimals;
    return Precision.round((Math.round(a * factor) - Math.round(b * factor)) / factor, decimals);
  }

  static multiply(a: number, b: number, decimals: number = Precision.DEFAULT_DECIMALS): number {
    return Precision.round(a * b, decimals);
  }

  static divide(a: number, b: number, decimals: number = Precision.DEFAULT_DECIMALS): number {
    if (b === 0) {
      throw new RangeError('Divisão por zero não permitida em Precision.divide');
    }
    return Precision.round(a / b, decimals);
  }

  static toCents(amount: number): number {
    return Math.round((amount + Number.EPSILON) * 100);
  }

  static fromCents(cents: number): number {
    return Precision.round(cents / 100, 2);
  }
}
