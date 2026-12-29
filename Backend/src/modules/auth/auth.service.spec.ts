import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  hashOpaqueToken,
  hashPassword,
} from 'src/common/utils/crypto.util';
import { signJwt } from 'src/common/utils/jwt.util';
import { IMailProvider } from 'src/infrastructure/mail/mail-provider.interface';
import { AuthService } from 'src/modules/auth/auth.service';
import {
  IGoogleTokenVerifier,
  IUserRecord,
  IUsersRepository,
} from 'src/modules/auth/interfaces/auth.interface';

const BASE_USER: IUserRecord = {
  id: '507f1f77bcf86cd799439011',
  name: 'Maria Artesã',
  email: 'maria@exemplo.com',
  role: 'CUSTOMER',
  isActive: true,
  tokenVersion: 0,
  preferredFulfillment: 'pickup_lafaiete',
  phone: null,
  cpf: null,
  address: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createTestHarness(configOverrides: Record<string, unknown> = {}) {
  const usersRepo: jest.Mocked<IUsersRepository> = {
    findRecordById: jest.fn(),
    findByEmail: jest.fn(),
    findByGoogleId: jest.fn(),
    findByPasswordResetTokenHash: jest.fn(),
    findAllInternal: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    softDeactivate: jest.fn(),
    reactivate: jest.fn(),
  };

  const googleVerifier: jest.Mocked<IGoogleTokenVerifier> = {
    verifyIdToken: jest.fn(),
  };

  const mailProvider: jest.Mocked<IMailProvider> = {
    mode: 'noop',
    send: jest.fn().mockResolvedValue({ id: 'mail-1', provider: 'noop' }),
  };

  const configMap: Record<string, unknown> = {
    JWT_SECRET: 'unit-test-jwt-secret-min-32-characters-long',
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_REFRESH_TTL_SECONDS: 604800,
    FRONTEND_URL: 'http://localhost:3000',
    GOOGLE_CLIENT_ID: 'google-client-id.apps.googleusercontent.com',
    NODE_ENV: 'test',
    ADMIN_EMAILS: 'env-admin@tremdeno.com.br',
    ...configOverrides,
  };

  const configService = {
    get: jest.fn((key: string) => configMap[key]),
  } as unknown as ConfigService;

  const eventEmitter = {
    emit: jest.fn(),
  } as unknown as EventEmitter2;

  const service = new AuthService(
    usersRepo,
    googleVerifier,
    mailProvider,
    configService,
    eventEmitter,
  );

  return { service, usersRepo, googleVerifier, mailProvider, eventEmitter };
}

describe('AuthService', () => {
  it('cria cliente via Google OAuth quando e-mail é novo e não está em ADMIN_EMAILS', async () => {
    const { service, usersRepo, googleVerifier } = createTestHarness();
    googleVerifier.verifyIdToken.mockResolvedValue({
      googleId: 'g-123',
      email: 'cliente@exemplo.com',
      name: 'Clara',
      emailVerified: true,
    });
    usersRepo.findByEmail.mockResolvedValue(null);
    usersRepo.createUser.mockResolvedValue({
      ...BASE_USER,
      email: 'cliente@exemplo.com',
      name: 'Clara',
      googleId: 'g-123',
    });
    usersRepo.updateUser.mockResolvedValue(BASE_USER);

    const result = await service.loginWithGoogle('fake-google-id-token');

    expect(usersRepo.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'CUSTOMER', email: 'cliente@exemplo.com' }),
    );
    expect(result.user.role).toBe('CUSTOMER');
    expect(result.isNewUser).toBe(true);
    expect(result.user.profileCompletion).toEqual({
      hasBasicInfo: false,
      hasShippingInfo: false,
      missingForPickup: ['phone'],
      missingForShipping: ['phone', 'cpf', 'address'],
    });
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
  });

  it('concede ADMIN automaticamente para e-mail listado em ADMIN_EMAILS', async () => {
    const { service, usersRepo, googleVerifier } = createTestHarness();
    googleVerifier.verifyIdToken.mockResolvedValue({
      googleId: 'g-admin',
      email: 'env-admin@tremdeno.com.br',
      name: 'Admin Principal',
      emailVerified: true,
    });
    usersRepo.findByEmail.mockResolvedValue(null);
    usersRepo.createUser.mockResolvedValue({
      ...BASE_USER,
      email: 'env-admin@tremdeno.com.br',
      name: 'Admin Principal',
      role: 'ADMIN',
      googleId: 'g-admin',
    });
    usersRepo.updateUser.mockResolvedValue(BASE_USER);

    const result = await service.loginWithGoogle('fake-google-id-token');

    expect(usersRepo.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'ADMIN' }),
    );
    expect(result.user.role).toBe('ADMIN');
    expect(result.user.isEnvAdmin).toBe(true);
  });

  it('bloqueia login por e-mail/senha para contas internas e permite apenas CUSTOMER', async () => {
    const { service, usersRepo } = createTestHarness();
    const passwordHash = await hashPassword('Senha123!');

    usersRepo.findByEmail.mockResolvedValue({
      ...BASE_USER,
      role: 'CATALOG',
      passwordHash,
    });
    await expect(
      service.loginWithEmailPassword('maria@exemplo.com', 'Senha123!'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    usersRepo.findByEmail.mockResolvedValue({
      ...BASE_USER,
      role: 'CUSTOMER',
      passwordHash,
    });
    usersRepo.updateUser.mockResolvedValue({
      ...BASE_USER,
      role: 'CUSTOMER',
      passwordHash,
    });
    const ok = await service.loginWithEmailPassword(
      'maria@exemplo.com',
      'Senha123!',
    );
    expect(ok.user.hasPassword).toBe(true);
    expect(ok.accessToken).toBeTruthy();
  });

  it('rotaciona refresh token e revoga sessão em tentativa de reuso', async () => {
    const { service, usersRepo } = createTestHarness();
    const passwordHash = await hashPassword('Senha123!');
    const customer = { ...BASE_USER, passwordHash };

    usersRepo.findByEmail.mockResolvedValue(customer);
    usersRepo.updateUser.mockResolvedValue(customer);
    const login = await service.loginWithEmailPassword(
      customer.email,
      'Senha123!',
    );

    usersRepo.findRecordById.mockResolvedValue({
      ...customer,
      refreshTokenHash: hashOpaqueToken(login.refreshToken),
      refreshTokenExpiresAt: new Date(Date.now() + 60_000),
    });
    const refreshed = await service.refreshSession(login.refreshToken);
    expect(refreshed.accessToken).toBeTruthy();

    // Reuso do refresh antigo com hash diferente no banco
    usersRepo.findRecordById.mockResolvedValue({
      ...customer,
      refreshTokenHash: 'different-hash',
      refreshTokenExpiresAt: new Date(Date.now() + 60_000),
    });
    await expect(
      service.refreshSession(login.refreshToken),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(usersRepo.updateUser).toHaveBeenCalledWith(
      customer.id,
      expect.objectContaining({
        incrementTokenVersion: true,
        refreshTokenHash: null,
      }),
    );
  });

  it('promove CUSTOMER existente ao cadastrar usuário interno, limpa senha e envia convite', async () => {
    const { service, usersRepo, mailProvider, eventEmitter } =
      createTestHarness();
    const actor = {
      id: 'admin-1',
      name: 'Admin',
      email: 'env-admin@tremdeno.com.br',
      role: 'ADMIN' as const,
      permissions: ['users:manage' as const],
      isActive: true,
      isEnvAdmin: true,
      hasPassword: false,
    };

    usersRepo.findByEmail.mockResolvedValue({
      ...BASE_USER,
      role: 'CUSTOMER',
      passwordHash: 'scrypt$salt$hash',
    });
    usersRepo.updateUser.mockResolvedValue({
      ...BASE_USER,
      role: 'SALES',
      passwordHash: undefined,
      tokenVersion: 1,
    });

    const result = await service.createInternalUser(
      { name: 'Maria Vendas', email: 'maria@exemplo.com', role: 'SALES' },
      actor,
    );

    expect(result.promotedFromCustomer).toBe(true);
    expect(result.inviteSent).toBe(true);
    expect(result.user.role).toBe('SALES');
    expect(usersRepo.updateUser).toHaveBeenCalledWith(
      BASE_USER.id,
      expect.objectContaining({
        role: 'SALES',
        passwordHash: null,
        incrementTokenVersion: true,
      }),
    );
    expect(mailProvider.send).toHaveBeenCalledTimes(1);
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'user.invited',
      expect.objectContaining({ promotedFromCustomer: true, role: 'SALES' }),
    );
  });

  it('impede rebaixamento ou inativação de e-mail protegido em ADMIN_EMAILS', async () => {
    const { service, usersRepo } = createTestHarness();
    const actor = {
      id: 'other-admin',
      name: 'Outro Admin',
      email: 'outro@tremdeno.com.br',
      role: 'ADMIN' as const,
      permissions: ['users:manage' as const],
      isActive: true,
      isEnvAdmin: false,
      hasPassword: false,
    };

    usersRepo.findRecordById.mockResolvedValue({
      ...BASE_USER,
      id: 'env-admin-id',
      email: 'env-admin@tremdeno.com.br',
      role: 'ADMIN',
    });

    await expect(
      service.updateInternalUser('env-admin-id', { role: 'SALES' }, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.setInternalUserStatus('env-admin-id', false, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejeita criação duplicada de interno ativo e redefinição com token expirado', async () => {
    const { service, usersRepo } = createTestHarness();
    const actor = {
      id: 'admin-1',
      name: 'Admin',
      email: 'env-admin@tremdeno.com.br',
      role: 'ADMIN' as const,
      permissions: ['users:manage' as const],
      isActive: true,
      isEnvAdmin: true,
      hasPassword: false,
    };

    usersRepo.findByEmail.mockResolvedValue({
      ...BASE_USER,
      role: 'FINANCE',
      isActive: true,
    });
    await expect(
      service.createInternalUser(
        { name: 'Dup', email: 'maria@exemplo.com', role: 'SALES' },
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    usersRepo.findByPasswordResetTokenHash.mockResolvedValue({
      ...BASE_USER,
      passwordResetExpiresAt: new Date(Date.now() - 1000),
    });
    await expect(
      service.resetPassword('token-expirado-1234567890', 'NovaSenha123!'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('retorna profileCompletion atualizado ao salvar WhatsApp em updateMyProfile', async () => {
    const { service, usersRepo } = createTestHarness();
    usersRepo.updateUser.mockResolvedValue({
      ...BASE_USER,
      phone: '31999998888',
      preferredFulfillment: 'pickup_lafaiete',
    });

    const profile = await service.updateMyProfile(BASE_USER.id, {
      phone: '31999998888',
      preferredFulfillment: 'pickup_lafaiete',
    });

    expect(profile.phone).toBe('31999998888');
    expect(profile.profileCompletion).toEqual({
      hasBasicInfo: true,
      hasShippingInfo: false,
      missingForPickup: [],
      missingForShipping: ['cpf', 'address'],
    });
  });

  it('verifyAccessToken evita descriptografar dados sensíveis e omite profileCompletion', async () => {
    const { service, usersRepo } = createTestHarness();
    usersRepo.findRecordById.mockResolvedValue({
      ...BASE_USER,
      phone: null,
      cpf: null,
      address: null,
    });

    const token = signJwt(
      {
        sub: BASE_USER.id,
        email: BASE_USER.email,
        role: BASE_USER.role,
        tokenVersion: BASE_USER.tokenVersion,
        type: 'access',
      },
      'unit-test-jwt-secret-min-32-characters-long',
      900,
      { issuer: 'trem-de-no-api', audience: 'trem-de-no-app' },
    );

    const authUser = await service.verifyAccessToken(token);

    expect(usersRepo.findRecordById).toHaveBeenCalledWith(BASE_USER.id, {
      decryptSensitive: false,
    });
    expect(authUser.id).toBe(BASE_USER.id);
    expect(authUser.profileCompletion).toBeUndefined();
  });

  it('getCurrentUser descriptografa o perfil e retorna profileCompletion preenchido', async () => {
    const { service, usersRepo } = createTestHarness();
    usersRepo.findRecordById.mockResolvedValue({
      ...BASE_USER,
      phone: '31999998888',
    });

    const authUser = await service.getCurrentUser(BASE_USER.id);

    expect(usersRepo.findRecordById).toHaveBeenCalledWith(BASE_USER.id);
    expect(authUser.profileCompletion).toEqual({
      hasBasicInfo: true,
      hasShippingInfo: false,
      missingForPickup: [],
      missingForShipping: ['cpf', 'address'],
    });
  });
});
