import { ConflictException, NotFoundException } from '@nestjs/common';
import { Document, Model, Types } from 'mongoose';
import { BaseRepository } from 'src/common/repositories/base.repository';

interface IMockEntity extends Document {
  isActive: boolean;
  currentStock: number;
}

class TestRepository extends BaseRepository<IMockEntity> {
  constructor(model: Model<IMockEntity>) {
    super(model);
  }
}

describe('BaseRepository.softDelete', () => {
  const validId = new Types.ObjectId().toHexString();

  function createMockModel(entity: Partial<IMockEntity> | null) {
    const findById = jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(entity),
    });
    const findByIdAndUpdate = jest.fn().mockReturnValue({
      exec: jest
        .fn()
        .mockResolvedValue(entity ? { ...entity, isActive: false } : null),
    });
    const deleteOne = jest.fn();

    return {
      model: { findById, findByIdAndUpdate, deleteOne } as unknown as Model<IMockEntity>,
      findById,
      findByIdAndUpdate,
      deleteOne,
    };
  }

  it('bloqueia soft delete quando currentStock é diferente de zero', async () => {
    const { model, findByIdAndUpdate, deleteOne } = createMockModel({
      isActive: true,
      currentStock: 3,
    });
    const repo = new TestRepository(model);

    await expect(repo.softDelete(validId)).rejects.toThrow(ConflictException);
    expect(findByIdAndUpdate).not.toHaveBeenCalled();
    expect(deleteOne).not.toHaveBeenCalled();
  });

  it('executa soft delete (isActive: false) quando currentStock === 0 sem chamar deleteOne', async () => {
    const { model, findByIdAndUpdate, deleteOne } = createMockModel({
      isActive: true,
      currentStock: 0,
    });
    const repo = new TestRepository(model);

    const updated = await repo.softDelete(validId);
    expect(updated.isActive).toBe(false);
    expect(findByIdAndUpdate).toHaveBeenCalledWith(
      expect.any(Types.ObjectId),
      { $set: { isActive: false } },
      { new: true },
    );
    expect(deleteOne).not.toHaveBeenCalled();
  });

  it('lança NotFoundException quando o registro não existe', async () => {
    const { model } = createMockModel(null);
    const repo = new TestRepository(model);

    await expect(repo.softDelete(validId)).rejects.toThrow(NotFoundException);
  });
});
