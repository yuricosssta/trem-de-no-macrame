import type { Request } from 'express';

export type UserRole =
  | 'ADMIN'
  | 'CATALOG'
  | 'SALES'
  | 'FINANCE'
  | 'CUSTOMER';

export type InternalUserRole = Exclude<UserRole, 'CUSTOMER'>;

export const INTERNAL_ROLES: readonly InternalUserRole[] = [
  'ADMIN',
  'CATALOG',
  'SALES',
  'FINANCE',
];

export type Permission =
  | 'catalog:read'
  | 'catalog:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'orders:read'
  | 'orders:write'
  | 'finance:read'
  | 'finance:write'
  | 'users:manage'
  | 'profile:self';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  ADMIN: [
    'catalog:read',
    'catalog:write',
    'inventory:read',
    'inventory:write',
    'orders:read',
    'orders:write',
    'finance:read',
    'finance:write',
    'users:manage',
    'profile:self',
  ],
  CATALOG: [
    'catalog:read',
    'catalog:write',
    'inventory:read',
    'inventory:write',
    'profile:self',
  ],
  SALES: [
    'catalog:read',
    'inventory:read',
    'orders:read',
    'orders:write',
    'profile:self',
  ],
  FINANCE: [
    'orders:read',
    'finance:read',
    'finance:write',
    'profile:self',
  ],
  CUSTOMER: ['profile:self'],
};

export type FulfillmentPreference =
  | 'pickup_lafaiete'
  | 'pickup_congonhas'
  | 'shipping';

export type ProfileFieldKey = 'name' | 'phone' | 'cpf' | 'address';

export interface IProfileCompletion {
  hasBasicInfo: boolean;
  hasShippingInfo: boolean;
  missingForPickup: ProfileFieldKey[];
  missingForShipping: ProfileFieldKey[];
}

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');
export const GOOGLE_TOKEN_VERIFIER = Symbol('GOOGLE_TOKEN_VERIFIER');

export interface IUserAddress {
  zipCode: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface IAuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: UserRole;
  permissions: Permission[];
  isActive: boolean;
  isEnvAdmin: boolean;
  hasPassword: boolean;
  profileCompletion?: IProfileCompletion;
}

export interface IUserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: UserRole;
  isEnvAdmin: boolean;
  hasPassword: boolean;
  preferredFulfillment: FulfillmentPreference;
  phone: string | null;
  cpf: string | null;
  address: IUserAddress | null;
  profileCompletion?: IProfileCompletion;
  updatedAt: string;
}

export interface IInternalUserItem {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: InternalUserRole;
  isActive: boolean;
  isEnvAdmin: boolean;
  invitedBy?: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface IUserRecord {
  id: string;
  name: string;
  email: string;
  googleId?: string;
  avatarUrl?: string;
  role: UserRole;
  isActive: boolean;
  tokenVersion: number;
  preferredFulfillment: FulfillmentPreference;
  phone: string | null;
  cpf: string | null;
  address: IUserAddress | null;
  passwordHash?: string;
  refreshTokenHash?: string;
  refreshTokenExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  invitedBy?: string;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateUserRecordInput {
  name: string;
  email: string;
  googleId?: string;
  avatarUrl?: string;
  role: UserRole;
  isActive?: boolean;
  invitedBy?: string;
  lastLoginAt?: Date;
}

export interface IUpdateUserRecordInput {
  name?: string;
  googleId?: string;
  avatarUrl?: string;
  role?: UserRole;
  isActive?: boolean;
  preferredFulfillment?: FulfillmentPreference;
  phone?: string | null;
  cpf?: string | null;
  address?: IUserAddress | null;
  passwordHash?: string | null;
  refreshTokenHash?: string | null;
  refreshTokenExpiresAt?: Date | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
  invitedBy?: string;
  lastLoginAt?: Date;
  incrementTokenVersion?: boolean;
}

export interface IJwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  tokenVersion: number;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
  [key: string]: unknown;
}

export interface IAuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  user: IAuthUser;
  isNewUser?: boolean;
}

export interface IGoogleIdentity {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  emailVerified: boolean;
}

export interface IGoogleTokenVerifier {
  verifyIdToken(idToken: string): Promise<IGoogleIdentity>;
}

export interface IFindUserOptions {
  decryptSensitive?: boolean;
}

export interface IUsersRepository {
  findRecordById(
    id: string,
    options?: IFindUserOptions,
  ): Promise<IUserRecord | null>;
  findByEmail(email: string): Promise<IUserRecord | null>;
  findByGoogleId(googleId: string): Promise<IUserRecord | null>;
  findByPasswordResetTokenHash(tokenHash: string): Promise<IUserRecord | null>;
  findAllInternal(): Promise<IUserRecord[]>;
  createUser(input: ICreateUserRecordInput): Promise<IUserRecord>;
  updateUser(id: string, input: IUpdateUserRecordInput): Promise<IUserRecord>;
  softDeactivate(id: string): Promise<IUserRecord>;
  reactivate(id: string): Promise<IUserRecord>;
}

export interface IAuthenticatedRequest extends Request {
  user?: IAuthUser;
}
