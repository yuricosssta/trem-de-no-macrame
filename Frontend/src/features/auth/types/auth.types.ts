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

export type FulfillmentPreference =
  | 'pickup_lafaiete'
  | 'pickup_congonhas'
  | 'shipping';

export type ProfileFieldKey = 'name' | 'phone' | 'cpf' | 'address';

export const PROFILE_FIELD_LABELS: Record<ProfileFieldKey, string> = {
  name: 'nome completo',
  phone: 'WhatsApp',
  cpf: 'CPF',
  address: 'endereço completo',
};

export interface ProfileCompletion {
  hasBasicInfo: boolean;
  hasShippingInfo: boolean;
  missingForPickup: ProfileFieldKey[];
  missingForShipping: ProfileFieldKey[];
}

export interface UserAddress {
  zipCode: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: UserRole;
  permissions: Permission[];
  isActive: boolean;
  isEnvAdmin: boolean;
  hasPassword: boolean;
  profileCompletion?: ProfileCompletion;
}

export interface UserProfile {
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
  address: UserAddress | null;
  profileCompletion?: ProfileCompletion;
  updatedAt: string;
}

export interface SessionResponse {
  authenticated: boolean;
  user: AuthUser | null;
}

export interface InternalUserListItem {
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

export interface AuthTokensPayload {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  user: AuthUser;
  isNewUser?: boolean;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'administrador(a)',
  CATALOG: 'catálogo & estoque',
  SALES: 'vendas & pedidos',
  FINANCE: 'financeiro',
  CUSTOMER: 'cliente',
};

export const ROLE_DESCRIPTIONS: Record<InternalUserRole, string> = {
  ADMIN: 'acesso total ao painel e gestão de usuários internos.',
  CATALOG: 'criação e edição de produtos, coleções e controle de estoque.',
  SALES: 'vendas manuais, reservas Pix e consulta de catálogo/estoque.',
  FINANCE: 'lançamentos financeiros, margens e leitura de pedidos.',
};

export function isInternalRole(role?: UserRole | null): boolean {
  if (!role) return false;
  return (INTERNAL_ROLES as readonly string[]).includes(role);
}

export function hasPermission(
  user: Pick<AuthUser, 'permissions'> | null | undefined,
  permission: Permission,
): boolean {
  if (!user) return false;
  return user.permissions.includes(permission);
}
