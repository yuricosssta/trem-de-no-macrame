import { SetMetadata } from '@nestjs/common';
import { UserRole } from 'src/modules/auth/interfaces/auth.interface';

export const ROLES_KEY = 'rbac_roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
