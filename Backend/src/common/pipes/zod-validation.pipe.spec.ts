import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const schema = z.object({
    name: z.string().min(2),
    price: z.number().positive(),
  });
  const pipe = new ZodValidationPipe(schema);

  it('permite payload válido', () => {
    const output = pipe.transform(
      { name: 'bolsa maré', price: 189 },
      { type: 'body' },
    );
    expect(output).toEqual({ name: 'bolsa maré', price: 189 });
  });

  it('lança BadRequestException com lista de erros por campo para payload inválido', () => {
    try {
      pipe.transform({ name: 'a', price: -5 }, { type: 'body' });
      fail('Deveria ter lançado BadRequestException');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse() as {
        errors: Array<{ field: string; message: string }>;
      };
      expect(response.errors).toHaveLength(2);
      expect(response.errors.map((err) => err.field)).toEqual(['name', 'price']);
    }
  });
});
