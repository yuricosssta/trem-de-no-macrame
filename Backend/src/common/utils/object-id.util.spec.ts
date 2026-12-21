import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { toObjectId } from 'src/common/utils/object-id.util';

describe('toObjectId', () => {
  it('converte uma string hexadecimal válida em Types.ObjectId', () => {
    const hex = '507f1f77bcf86cd799439011';
    const result = toObjectId(hex);

    expect(result).toBeInstanceOf(Types.ObjectId);
    expect(result.toHexString()).toBe(hex);
  });

  it('retorna o próprio ObjectId quando já instanciado', () => {
    const existing = new Types.ObjectId();
    expect(toObjectId(existing)).toBe(existing);
  });

  it('lança BadRequestException para ID inválido', () => {
    expect(() => toObjectId('id-invalido')).toThrow(BadRequestException);
  });
});
