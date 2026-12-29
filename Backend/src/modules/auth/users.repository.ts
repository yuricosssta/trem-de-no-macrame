import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { BaseRepository } from 'src/common/repositories/base.repository';
import {
  decryptField,
  decryptJson,
  encryptField,
  encryptJson,
} from 'src/common/utils/crypto.util';
import { toObjectId } from 'src/common/utils/object-id.util';
import {
  ICreateUserRecordInput,
  IFindUserOptions,
  INTERNAL_ROLES,
  IUpdateUserRecordInput,
  IUserAddress,
  IUserRecord,
  IUsersRepository,
} from 'src/modules/auth/interfaces/auth.interface';
import { UserEntity } from 'src/modules/auth/schemas/user.schema';

const DB_UNAVAILABLE_MESSAGE =
  'Banco de dados indisponível. Configure MONGODB_URI para usar autenticação e gestão de usuários.';

@Injectable()
export class UsersMongoRepository
  extends BaseRepository<UserEntity>
  implements IUsersRepository
{
  private readonly logger = new Logger(UsersMongoRepository.name);
  private readonly encryptionKey: string;

  constructor(
    @InjectModel(UserEntity.name) model: Model<UserEntity>,
    configService: ConfigService,
  ) {
    super(model);
    this.encryptionKey = configService.get<string>('DATA_ENCRYPTION_KEY') ?? '';
  }

  private assertConnected(): void {
    if (this.model.db.readyState !== 1) {
      throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
    }
  }

  private safeDecryptField(
    encrypted: string,
    fieldName: string,
    userId: string,
  ): string | null {
    try {
      return decryptField(encrypted, this.encryptionKey);
    } catch {
      this.logger.warn(
        `Falha ao descriptografar ${fieldName} do usuário ${userId} — verifique se DATA_ENCRYPTION_KEY foi alterada.`,
      );
      return null;
    }
  }

  private safeDecryptAddress(
    encrypted: string,
    userId: string,
  ): IUserAddress | null {
    try {
      return decryptJson<IUserAddress>(encrypted, this.encryptionKey);
    } catch {
      this.logger.warn(
        `Falha ao descriptografar address do usuário ${userId} — verifique se DATA_ENCRYPTION_KEY foi alterada.`,
      );
      return null;
    }
  }

  private mapEntityToRecord(
    entity: UserEntity,
    decryptSensitive = true,
  ): IUserRecord {
    const userId = String(entity._id);
    const phone =
      decryptSensitive && entity.phoneEncrypted
        ? this.safeDecryptField(entity.phoneEncrypted, 'phone', userId)
        : null;
    const cpf =
      decryptSensitive && entity.cpfEncrypted
        ? this.safeDecryptField(entity.cpfEncrypted, 'cpf', userId)
        : null;
    const address =
      decryptSensitive && entity.addressEncrypted
        ? this.safeDecryptAddress(entity.addressEncrypted, userId)
        : null;

    return {
      id: userId,
      name: entity.name,
      email: entity.email,
      googleId: entity.googleId,
      avatarUrl: entity.avatarUrl,
      role: entity.role,
      isActive: entity.isActive,
      tokenVersion: entity.tokenVersion ?? 0,
      preferredFulfillment: entity.preferredFulfillment ?? 'pickup_lafaiete',
      phone,
      cpf,
      address,
      passwordHash: entity.passwordHash,
      refreshTokenHash: entity.refreshTokenHash,
      refreshTokenExpiresAt: entity.refreshTokenExpiresAt,
      passwordResetTokenHash: entity.passwordResetTokenHash,
      passwordResetExpiresAt: entity.passwordResetExpiresAt,
      invitedBy: entity.invitedBy,
      lastLoginAt: entity.lastLoginAt,
      createdAt: entity.createdAt ?? new Date(),
      updatedAt: entity.updatedAt ?? new Date(),
    };
  }

  async findRecordById(
    id: string,
    options?: IFindUserOptions,
  ): Promise<IUserRecord | null> {
    this.assertConnected();
    const decryptSensitive = options?.decryptSensitive ?? true;
    const objectId = toObjectId(id);
    const query = this.model.findById(objectId);
    if (!decryptSensitive) {
      query.select('-phoneEncrypted -cpfEncrypted -addressEncrypted');
    }
    const doc = await query.exec();
    return doc ? this.mapEntityToRecord(doc, decryptSensitive) : null;
  }

  async findByEmail(email: string): Promise<IUserRecord | null> {
    this.assertConnected();
    const normalized = email.trim().toLowerCase();
    const doc = await this.model
      .findOne({ email: normalized } as QueryFilter<UserEntity>)
      .exec();
    return doc ? this.mapEntityToRecord(doc) : null;
  }

  async findByGoogleId(googleId: string): Promise<IUserRecord | null> {
    this.assertConnected();
    const doc = await this.model
      .findOne({ googleId } as QueryFilter<UserEntity>)
      .exec();
    return doc ? this.mapEntityToRecord(doc) : null;
  }

  async findByPasswordResetTokenHash(
    tokenHash: string,
  ): Promise<IUserRecord | null> {
    this.assertConnected();
    const doc = await this.model
      .findOne({ passwordResetTokenHash: tokenHash } as QueryFilter<UserEntity>)
      .exec();
    return doc ? this.mapEntityToRecord(doc) : null;
  }

  async findAllInternal(): Promise<IUserRecord[]> {
    this.assertConnected();
    const docs = await this.model
      .find({ role: { $in: [...INTERNAL_ROLES] } } as QueryFilter<UserEntity>)
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((doc) => this.mapEntityToRecord(doc));
  }

  async createUser(input: ICreateUserRecordInput): Promise<IUserRecord> {
    this.assertConnected();
    const created = await this.model.create({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      googleId: input.googleId,
      avatarUrl: input.avatarUrl,
      role: input.role,
      isActive: input.isActive ?? true,
      tokenVersion: 0,
      preferredFulfillment: 'pickup_lafaiete',
      invitedBy: input.invitedBy,
      lastLoginAt: input.lastLoginAt,
    });
    return this.mapEntityToRecord(created);
  }

  async updateUser(
    id: string,
    input: IUpdateUserRecordInput,
  ): Promise<IUserRecord> {
    this.assertConnected();
    const objectId = toObjectId(id);

    const setPayload: Record<string, unknown> = {};
    const unsetPayload: Record<string, 1> = {};

    if (input.name !== undefined) setPayload.name = input.name.trim();
    if (input.googleId !== undefined) setPayload.googleId = input.googleId;
    if (input.avatarUrl !== undefined) setPayload.avatarUrl = input.avatarUrl;
    if (input.role !== undefined) setPayload.role = input.role;
    if (input.isActive !== undefined) setPayload.isActive = input.isActive;
    if (input.preferredFulfillment !== undefined) {
      setPayload.preferredFulfillment = input.preferredFulfillment;
    }
    if (input.invitedBy !== undefined) setPayload.invitedBy = input.invitedBy;
    if (input.lastLoginAt !== undefined) {
      setPayload.lastLoginAt = input.lastLoginAt;
    }

    if (input.phone !== undefined) {
      setPayload.phoneEncrypted =
        input.phone && input.phone.trim().length > 0
          ? encryptField(input.phone.trim(), this.encryptionKey)
          : null;
    }

    if (input.cpf !== undefined) {
      setPayload.cpfEncrypted =
        input.cpf && input.cpf.trim().length > 0
          ? encryptField(input.cpf.trim(), this.encryptionKey)
          : null;
    }

    if (input.address !== undefined) {
      setPayload.addressEncrypted = input.address
        ? encryptJson(input.address, this.encryptionKey)
        : null;
    }

    if (input.passwordHash === null) {
      unsetPayload.passwordHash = 1;
    } else if (input.passwordHash !== undefined) {
      setPayload.passwordHash = input.passwordHash;
    }

    if (input.refreshTokenHash === null) {
      unsetPayload.refreshTokenHash = 1;
    } else if (input.refreshTokenHash !== undefined) {
      setPayload.refreshTokenHash = input.refreshTokenHash;
    }

    if (input.refreshTokenExpiresAt === null) {
      unsetPayload.refreshTokenExpiresAt = 1;
    } else if (input.refreshTokenExpiresAt !== undefined) {
      setPayload.refreshTokenExpiresAt = input.refreshTokenExpiresAt;
    }

    if (input.passwordResetTokenHash === null) {
      unsetPayload.passwordResetTokenHash = 1;
    } else if (input.passwordResetTokenHash !== undefined) {
      setPayload.passwordResetTokenHash = input.passwordResetTokenHash;
    }

    if (input.passwordResetExpiresAt === null) {
      unsetPayload.passwordResetExpiresAt = 1;
    } else if (input.passwordResetExpiresAt !== undefined) {
      setPayload.passwordResetExpiresAt = input.passwordResetExpiresAt;
    }

    const updateDoc: Record<string, unknown> = {};
    if (Object.keys(setPayload).length > 0) updateDoc.$set = setPayload;
    if (Object.keys(unsetPayload).length > 0) updateDoc.$unset = unsetPayload;
    if (input.incrementTokenVersion) updateDoc.$inc = { tokenVersion: 1 };

    const updated = await this.model
      .findByIdAndUpdate(objectId, updateDoc, { returnDocument: 'after' })
      .exec();

    if (!updated) {
      throw new NotFoundException(
        `Usuário não encontrado para o ID "${objectId.toHexString()}".`,
      );
    }

    return this.mapEntityToRecord(updated);
  }

  async softDeactivate(id: string): Promise<IUserRecord> {
    this.assertConnected();
    await this.softDelete(id, { requireZeroStock: false });
    const objectId = toObjectId(id);
    const updated = await this.model
      .findByIdAndUpdate(
        objectId,
        {
          $inc: { tokenVersion: 1 },
          $unset: { refreshTokenHash: 1, refreshTokenExpiresAt: 1 },
        },
        { returnDocument: 'after' },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException(
        `Usuário não encontrado para o ID "${objectId.toHexString()}".`,
      );
    }

    return this.mapEntityToRecord(updated);
  }

  async reactivate(id: string): Promise<IUserRecord> {
    this.assertConnected();
    return this.updateUser(id, { isActive: true });
  }
}

@Injectable()
export class UsersUnavailableRepository implements IUsersRepository {
  constructor(@Optional() _unused?: never) {}

  private fail(): never {
    throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
  }

  async findRecordById(): Promise<IUserRecord | null> {
    return this.fail();
  }

  async findByEmail(): Promise<IUserRecord | null> {
    return this.fail();
  }

  async findByGoogleId(): Promise<IUserRecord | null> {
    return this.fail();
  }

  async findByPasswordResetTokenHash(): Promise<IUserRecord | null> {
    return this.fail();
  }

  async findAllInternal(): Promise<IUserRecord[]> {
    return this.fail();
  }

  async createUser(): Promise<IUserRecord> {
    return this.fail();
  }

  async updateUser(): Promise<IUserRecord> {
    return this.fail();
  }

  async softDeactivate(): Promise<IUserRecord> {
    return this.fail();
  }

  async reactivate(): Promise<IUserRecord> {
    return this.fail();
  }
}
