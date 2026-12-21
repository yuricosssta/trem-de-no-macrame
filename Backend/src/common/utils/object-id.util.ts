import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';

/**
 * Valida e instancia obrigatoriamente um Types.ObjectId do MongoDB.
 */
export function toObjectId(id: string | Types.ObjectId): Types.ObjectId {
  if (id instanceof Types.ObjectId) {
    return id;
  }
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
    throw new BadRequestException(`Identificador MongoDB inválido: "${String(id)}"`);
  }
  return new Types.ObjectId(id);
}
