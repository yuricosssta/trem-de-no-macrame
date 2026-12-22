import { SetMetadata } from '@nestjs/common';
import { Permission } from 'src/modules/auth/interfaces/auth.interface';

export const PERMISSIONS_KEY = 'rbac_permissions';
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
