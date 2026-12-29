import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IUserInvitedEvent,
} from 'src/common/events/domain-events';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from 'src/common/utils/crypto.util';
import { signJwt, verifyJwt } from 'src/common/utils/jwt.util';
import {
  IMailProvider,
  MAIL_PROVIDER,
} from 'src/infrastructure/mail/mail-provider.interface';
import {
  CreateInternalUserDto,
  SetPasswordDto,
  UpdateInternalUserDto,
  UpdateProfileDto,
} from 'src/modules/auth/dto/auth.dto';
import {
  GOOGLE_TOKEN_VERIFIER,
  IAuthTokensResponse,
  IAuthUser,
  IGoogleTokenVerifier,
  IInternalUserItem,
  INTERNAL_ROLES,
  InternalUserRole,
  IJwtPayload,
  IUserProfile,
  IUserRecord,
  IUsersRepository,
  ROLE_PERMISSIONS,
  USERS_REPOSITORY,
} from 'src/modules/auth/interfaces/auth.interface';
import { evaluateProfileCompletion } from 'src/modules/auth/utils/profile-completion.util';

const JWT_ISSUER = 'trem-de-no-api';
const JWT_AUDIENCE = 'trem-de-no-app';
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const INVALID_CREDENTIALS_MESSAGE =
  'E-mail ou senha inválidos. Se sua conta usa Google, entre com o botão do Google.';

const ROLE_LABELS: Record<InternalUserRole, string> = {
  ADMIN: 'Administrador(a)',
  CATALOG: 'Catálogo & Estoque',
  SALES: 'Vendas & Pedidos',
  FINANCE: 'Financeiro',
};

function parseAdminEmails(raw: string): Set<string> {
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0),
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly jwtSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;
  private readonly frontendUrl: string;
  private readonly googleClientId: string;
  private readonly nodeEnv: string;
  private readonly adminEmails: Set<string>;

  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: IUsersRepository,
    @Inject(GOOGLE_TOKEN_VERIFIER)
    private readonly googleTokenVerifier: IGoogleTokenVerifier,
    @Inject(MAIL_PROVIDER)
    private readonly mailProvider: IMailProvider,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.jwtSecret = this.configService.get<string>('JWT_SECRET') ?? '';
    this.accessTtlSeconds =
      this.configService.get<number>('JWT_ACCESS_TTL_SECONDS') ?? 900;
    this.refreshTtlSeconds =
      this.configService.get<number>('JWT_REFRESH_TTL_SECONDS') ?? 604800;
    this.frontendUrl = (
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    this.googleClientId = (
      this.configService.get<string>('GOOGLE_CLIENT_ID') ?? ''
    ).trim();
    this.nodeEnv = this.configService.get<string>('NODE_ENV') ?? 'development';
    this.adminEmails = parseAdminEmails(
      this.configService.get<string>('ADMIN_EMAILS') ?? '',
    );
  }

  getPublicConfig(): { googleEnabled: boolean } {
    return {
      googleEnabled: this.googleClientId.length > 0,
    };
  }

  private isEnvAdmin(email: string): boolean {
    return this.adminEmails.has(email.trim().toLowerCase());
  }

  private isInternalRole(role: string): role is InternalUserRole {
    return (INTERNAL_ROLES as readonly string[]).includes(role);
  }

  private toAuthUser(
    record: IUserRecord,
    includeProfileCompletion = true,
  ): IAuthUser {
    const envAdmin = this.isEnvAdmin(record.email);
    const effectiveRole = envAdmin ? 'ADMIN' : record.role;
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      avatarUrl: record.avatarUrl,
      role: effectiveRole,
      permissions: [...ROLE_PERMISSIONS[effectiveRole]],
      isActive: envAdmin ? true : record.isActive,
      isEnvAdmin: envAdmin,
      hasPassword: Boolean(record.passwordHash),
      ...(includeProfileCompletion
        ? { profileCompletion: evaluateProfileCompletion(record) }
        : {}),
    };
  }

  private toUserProfile(record: IUserRecord): IUserProfile {
    const envAdmin = this.isEnvAdmin(record.email);
    const effectiveRole = envAdmin ? 'ADMIN' : record.role;
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      avatarUrl: record.avatarUrl,
      role: effectiveRole,
      isEnvAdmin: envAdmin,
      hasPassword: Boolean(record.passwordHash),
      preferredFulfillment: record.preferredFulfillment,
      phone: record.phone,
      cpf: record.cpf,
      address: record.address,
      profileCompletion: evaluateProfileCompletion(record),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private toInternalUserItem(record: IUserRecord): IInternalUserItem {
    const envAdmin = this.isEnvAdmin(record.email);
    const effectiveRole: InternalUserRole = envAdmin
      ? 'ADMIN'
      : this.isInternalRole(record.role)
        ? record.role
        : 'CATALOG';
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      avatarUrl: record.avatarUrl,
      role: effectiveRole,
      isActive: envAdmin ? true : record.isActive,
      isEnvAdmin: envAdmin,
      invitedBy: record.invitedBy,
      lastLoginAt: record.lastLoginAt?.toISOString(),
      createdAt: record.createdAt.toISOString(),
    };
  }

  private async issueTokens(
    record: IUserRecord,
    options?: { isNewUser?: boolean },
  ): Promise<IAuthTokensResponse> {
    const authUser = this.toAuthUser(record);
    const accessToken = signJwt<IJwtPayload>(
      {
        sub: record.id,
        email: record.email,
        role: authUser.role,
        tokenVersion: record.tokenVersion,
        type: 'access',
      },
      this.jwtSecret,
      this.accessTtlSeconds,
      { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
    );

    const refreshToken = signJwt<IJwtPayload>(
      {
        sub: record.id,
        email: record.email,
        role: authUser.role,
        tokenVersion: record.tokenVersion,
        type: 'refresh',
      },
      this.jwtSecret,
      this.refreshTtlSeconds,
      { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
    );

    await this.usersRepository.updateUser(record.id, {
      refreshTokenHash: hashOpaqueToken(refreshToken),
      refreshTokenExpiresAt: new Date(
        Date.now() + this.refreshTtlSeconds * 1000,
      ),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessTtlSeconds,
      refreshExpiresIn: this.refreshTtlSeconds,
      user: authUser,
      ...(options?.isNewUser !== undefined
        ? { isNewUser: options.isNewUser }
        : {}),
    };
  }

  async loginWithGoogle(idToken: string): Promise<IAuthTokensResponse> {
    const identity = await this.googleTokenVerifier.verifyIdToken(idToken);
    const envAdmin = this.isEnvAdmin(identity.email);

    let record = await this.usersRepository.findByEmail(identity.email);
    let isNewUser = false;

    if (record) {
      if (!record.isActive && !envAdmin) {
        throw new ForbiddenException(
          'Sua conta está inativa. Entre em contato com a administração da trem de nó.',
        );
      }

      if (record.googleId && record.googleId !== identity.googleId) {
        throw new UnauthorizedException(
          'Este e-mail já está vinculado a outra conta Google.',
        );
      }

      record = await this.usersRepository.updateUser(record.id, {
        googleId: identity.googleId,
        avatarUrl: identity.avatarUrl ?? record.avatarUrl,
        name: record.name || identity.name,
        lastLoginAt: new Date(),
        ...(envAdmin
          ? {
              role: 'ADMIN',
              isActive: true,
              passwordHash: null,
              passwordResetTokenHash: null,
              passwordResetExpiresAt: null,
            }
          : {}),
      });
    } else {
      isNewUser = true;
      record = await this.usersRepository.createUser({
        name: identity.name,
        email: identity.email,
        googleId: identity.googleId,
        avatarUrl: identity.avatarUrl,
        role: envAdmin ? 'ADMIN' : 'CUSTOMER',
        isActive: true,
        lastLoginAt: new Date(),
      });
    }

    return this.issueTokens(record, { isNewUser });
  }

  async loginWithEmailPassword(
    email: string,
    password: string,
  ): Promise<IAuthTokensResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const record = await this.usersRepository.findByEmail(normalizedEmail);

    if (
      !record ||
      !record.isActive ||
      this.isEnvAdmin(record.email) ||
      record.role !== 'CUSTOMER' ||
      !record.passwordHash
    ) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const valid = await verifyPassword(password, record.passwordHash);
    if (!valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const updated = await this.usersRepository.updateUser(record.id, {
      lastLoginAt: new Date(),
    });
    return this.issueTokens(updated);
  }

  async refreshSession(refreshToken: string): Promise<IAuthTokensResponse> {
    let payload: IJwtPayload;
    try {
      payload = verifyJwt<IJwtPayload>(refreshToken, this.jwtSecret, {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
    } catch {
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }

    if (payload.type !== 'refresh' || !payload.sub) {
      throw new UnauthorizedException('Refresh token inválido.');
    }

    const record = await this.usersRepository.findRecordById(payload.sub);
    if (!record) {
      throw new UnauthorizedException('Sessão inválida. Entre novamente.');
    }

    const envAdmin = this.isEnvAdmin(record.email);
    if (!record.isActive && !envAdmin) {
      throw new UnauthorizedException('Conta inativa. Sessão encerrada.');
    }

    if (record.tokenVersion !== payload.tokenVersion) {
      throw new UnauthorizedException('Sessão revogada. Entre novamente.');
    }

    const incomingHash = hashOpaqueToken(refreshToken);
    const expiredInDb =
      !record.refreshTokenExpiresAt ||
      record.refreshTokenExpiresAt.getTime() <= Date.now();

    if (
      !record.refreshTokenHash ||
      record.refreshTokenHash !== incomingHash ||
      expiredInDb
    ) {
      await this.usersRepository.updateUser(record.id, {
        incrementTokenVersion: true,
        refreshTokenHash: null,
        refreshTokenExpiresAt: null,
      });
      throw new UnauthorizedException(
        'Sessão inválida ou reutilizada. Entre novamente.',
      );
    }

    return this.issueTokens(record);
  }

  async logout(userId: string): Promise<{ success: true }> {
    await this.usersRepository.updateUser(userId, {
      incrementTokenVersion: true,
      refreshTokenHash: null,
      refreshTokenExpiresAt: null,
    });
    return { success: true };
  }

  async verifyAccessToken(token: string): Promise<IAuthUser> {
    let payload: IJwtPayload;
    try {
      payload = verifyJwt<IJwtPayload>(token, this.jwtSecret, {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
    } catch {
      throw new UnauthorizedException('Token de acesso inválido ou expirado.');
    }

    if (payload.type !== 'access' || !payload.sub) {
      throw new UnauthorizedException('Token de acesso inválido.');
    }

    const record = await this.usersRepository.findRecordById(payload.sub, {
      decryptSensitive: false,
    });
    if (!record) {
      throw new UnauthorizedException('Usuário não encontrado.');
    }

    const envAdmin = this.isEnvAdmin(record.email);
    if (!record.isActive && !envAdmin) {
      throw new UnauthorizedException('Conta inativa.');
    }

    if (record.tokenVersion !== payload.tokenVersion) {
      throw new UnauthorizedException('Sessão revogada. Entre novamente.');
    }

    return this.toAuthUser(record, false);
  }

  async getCurrentUser(userId: string): Promise<IAuthUser> {
    const record = await this.usersRepository.findRecordById(userId);
    if (!record) {
      throw new UnauthorizedException('Usuário não encontrado.');
    }

    const envAdmin = this.isEnvAdmin(record.email);
    if (!record.isActive && !envAdmin) {
      throw new UnauthorizedException('Conta inativa.');
    }

    return this.toAuthUser(record, true);
  }

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const genericResponse = {
      message:
        'Se o e-mail corresponder a uma conta de cliente ativa, enviaremos um link para redefinição de senha.',
    };

    const normalizedEmail = email.trim().toLowerCase();
    const record = await this.usersRepository.findByEmail(normalizedEmail);

    if (
      !record ||
      !record.isActive ||
      this.isEnvAdmin(record.email) ||
      record.role !== 'CUSTOMER'
    ) {
      return genericResponse;
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.usersRepository.updateUser(record.id, {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: expiresAt,
    });

    const resetUrl = `${this.frontendUrl}/redefinir-senha?token=${encodeURIComponent(rawToken)}`;
    const html = `
      <div style="font-family: sans-serif; color: #523626; line-height: 1.6;">
        <h2 style="color: #A85434; font-weight: 500;">redefinição de senha — trem de nó</h2>
        <p>Olá, ${escapeHtml(record.name)}!</p>
        <p>Recebemos um pedido para criar ou redefinir a senha de acesso com e-mail na sua conta.</p>
        <p>
          <a href="${escapeHtml(resetUrl)}" style="display: inline-block; padding: 12px 24px; background-color: #A85434; color: #FFFFFF; text-decoration: none; border-radius: 9999px;">
            definir nova senha
          </a>
        </p>
        <p style="font-size: 13px; color: #7A5C4B;">Este link expira em 1 hora. Se você não solicitou, basta ignorar este e-mail.</p>
      </div>
    `;

    try {
      await this.mailProvider.send({
        to: record.email,
        subject: 'trem de nó — redefinição de senha',
        html,
      });
    } catch (error) {
      this.logger.error(
        `Falha ao enviar e-mail de redefinição para ${record.email}: ${(error as Error).message}`,
      );
    }

    if (this.mailProvider.mode === 'noop' && this.nodeEnv === 'development') {
      this.logger.log(
        `[DEV NoopMail] Link de redefinição de senha para ${record.email}: ${resetUrl}`,
      );
    }

    return genericResponse;
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const tokenHash = hashOpaqueToken(token);
    const record =
      await this.usersRepository.findByPasswordResetTokenHash(tokenHash);

    if (
      !record ||
      !record.isActive ||
      this.isEnvAdmin(record.email) ||
      record.role !== 'CUSTOMER' ||
      !record.passwordResetExpiresAt ||
      record.passwordResetExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Link de redefinição inválido ou expirado. Solicite um novo link.',
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await this.usersRepository.updateUser(record.id, {
      passwordHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      refreshTokenHash: null,
      refreshTokenExpiresAt: null,
      incrementTokenVersion: true,
    });

    return {
      message: 'Senha redefinida com sucesso! Você já pode entrar com e-mail e senha.',
    };
  }

  async getMyProfile(userId: string): Promise<IUserProfile> {
    const record = await this.usersRepository.findRecordById(userId);
    if (!record) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    return this.toUserProfile(record);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<IUserProfile> {
    const updated = await this.usersRepository.updateUser(userId, {
      name: dto.name,
      phone: dto.phone === '' ? null : dto.phone,
      cpf: dto.cpf === '' ? null : dto.cpf,
      preferredFulfillment: dto.preferredFulfillment,
      address: dto.address,
    });
    return this.toUserProfile(updated);
  }

  async setMyPassword(
    userId: string,
    dto: SetPasswordDto,
  ): Promise<IAuthTokensResponse> {
    const record = await this.usersRepository.findRecordById(userId);
    if (!record) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    if (this.isEnvAdmin(record.email) || record.role !== 'CUSTOMER') {
      throw new ForbiddenException(
        'Contas internas utilizam exclusivamente login social do Google.',
      );
    }

    if (record.passwordHash) {
      if (!dto.currentPassword) {
        throw new BadRequestException(
          'Informe sua senha atual para alterá-la.',
        );
      }
      const matches = await verifyPassword(
        dto.currentPassword,
        record.passwordHash,
      );
      if (!matches) {
        throw new UnauthorizedException('Senha atual incorreta.');
      }
    }

    const passwordHash = await hashPassword(dto.newPassword);
    const updated = await this.usersRepository.updateUser(record.id, {
      passwordHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      incrementTokenVersion: true,
    });

    return this.issueTokens(updated);
  }

  async listInternalUsers(): Promise<IInternalUserItem[]> {
    const records = await this.usersRepository.findAllInternal();
    return records.map((record) => this.toInternalUserItem(record));
  }

  async createInternalUser(
    dto: CreateInternalUserDto,
    actor: IAuthUser,
  ): Promise<{
    user: IInternalUserItem;
    promotedFromCustomer: boolean;
    inviteSent: boolean;
  }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.usersRepository.findByEmail(normalizedEmail);
    let promotedFromCustomer = false;
    let saved: IUserRecord;

    if (existing) {
      if (this.isEnvAdmin(existing.email)) {
        throw new ConflictException(
          'Este e-mail já é um administrador protegido via variável de ambiente.',
        );
      }

      if (this.isInternalRole(existing.role) && existing.isActive) {
        throw new ConflictException(
          'Já existe um usuário interno ativo com este e-mail.',
        );
      }

      promotedFromCustomer = existing.role === 'CUSTOMER';
      saved = await this.usersRepository.updateUser(existing.id, {
        name: dto.name,
        role: dto.role,
        isActive: true,
        invitedBy: actor.id,
        passwordHash: null,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
        refreshTokenExpiresAt: null,
        incrementTokenVersion: true,
      });
    } else {
      saved = await this.usersRepository.createUser({
        name: dto.name,
        email: normalizedEmail,
        role: dto.role,
        isActive: true,
        invitedBy: actor.id,
      });
    }

    const loginUrl = `${this.frontendUrl}/entrar`;
    const roleLabel = ROLE_LABELS[dto.role];
    const html = `
      <div style="font-family: sans-serif; color: #523626; line-height: 1.6;">
        <h2 style="color: #A85434; font-weight: 500;">bem-vinda(o) ao painel trem de nó</h2>
        <p>Olá, ${escapeHtml(saved.name)}!</p>
        <p>Seu e-mail foi autorizado como <strong>${escapeHtml(roleLabel)}</strong> no painel interno da trem de nó.</p>
        <p>Para acessar, clique no botão abaixo e entre usando o <strong>Google</strong> com o e-mail <strong>${escapeHtml(saved.email)}</strong>:</p>
        <p>
          <a href="${escapeHtml(loginUrl)}" style="display: inline-block; padding: 12px 24px; background-color: #A85434; color: #FFFFFF; text-decoration: none; border-radius: 9999px;">
            acessar o painel
          </a>
        </p>
      </div>
    `;

    let inviteSent = false;
    try {
      await this.mailProvider.send({
        to: saved.email,
        subject: 'trem de nó — acesso ao painel interno liberado',
        html,
      });
      inviteSent = true;
    } catch (error) {
      this.logger.error(
        `Falha ao enviar convite para ${saved.email}: ${(error as Error).message}`,
      );
    }

    if (this.mailProvider.mode === 'noop' && this.nodeEnv === 'development') {
      this.logger.log(
        `[DEV NoopMail] Convite interno (${dto.role}) para ${saved.email}: ${loginUrl}`,
      );
    }

    const invitedEvent: IUserInvitedEvent = {
      userId: saved.id,
      email: saved.email,
      role: dto.role,
      invitedBy: actor.id,
      promotedFromCustomer,
      occurredAt: new Date().toISOString(),
    };
    this.eventEmitter.emit(DOMAIN_EVENTS.USER_INVITED, invitedEvent);

    return {
      user: this.toInternalUserItem(saved),
      promotedFromCustomer,
      inviteSent,
    };
  }

  async updateInternalUser(
    targetId: string,
    dto: UpdateInternalUserDto,
    actor: IAuthUser,
  ): Promise<IInternalUserItem> {
    const target = await this.usersRepository.findRecordById(targetId);
    if (!target || !this.isInternalRole(target.role)) {
      throw new NotFoundException('Usuário interno não encontrado.');
    }

    const roleChanging = dto.role !== undefined && dto.role !== target.role;

    if (roleChanging && this.isEnvAdmin(target.email)) {
      throw new ForbiddenException(
        'Não é permitido alterar o papel de um administrador protegido no .env.',
      );
    }

    if (roleChanging && target.id === actor.id) {
      throw new ForbiddenException(
        'Você não pode alterar o próprio papel de acesso.',
      );
    }

    const updated = await this.usersRepository.updateUser(target.id, {
      name: dto.name,
      role: dto.role,
      ...(roleChanging
        ? {
            refreshTokenHash: null,
            refreshTokenExpiresAt: null,
            incrementTokenVersion: true,
          }
        : {}),
    });

    return this.toInternalUserItem(updated);
  }

  async setInternalUserStatus(
    targetId: string,
    isActive: boolean,
    actor: IAuthUser,
  ): Promise<IInternalUserItem> {
    const target = await this.usersRepository.findRecordById(targetId);
    if (!target || !this.isInternalRole(target.role)) {
      throw new NotFoundException('Usuário interno não encontrado.');
    }

    if (!isActive && this.isEnvAdmin(target.email)) {
      throw new ForbiddenException(
        'Não é permitido inativar um administrador protegido no .env.',
      );
    }

    if (!isActive && target.id === actor.id) {
      throw new ForbiddenException('Você não pode inativar a própria conta.');
    }

    const updated = isActive
      ? await this.usersRepository.reactivate(target.id)
      : await this.usersRepository.softDeactivate(target.id);

    return this.toInternalUserItem(updated);
  }
}
