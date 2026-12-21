export type UserRole = 'ADMIN' | 'OPERATOR' | 'CUSTOMER';

export interface IAuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}
