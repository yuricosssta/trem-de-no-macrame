import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from 'src/modules/auth/guards/permissions.guard';
import { RolesGuard } from 'src/modules/auth/guards/roles.guard';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';

function createContext(user?: IAuthUser): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RBAC Guards', () => {
  it('RolesGuard permite papel autorizado e bloqueia papel não autorizado', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['ADMIN']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const adminUser: IAuthUser = {
      id: '1',
      name: 'Admin',
      email: 'a@x.com',
      role: 'ADMIN',
      permissions: ['users:manage'],
      isActive: true,
      isEnvAdmin: true,
      hasPassword: false,
    };
    const salesUser: IAuthUser = { ...adminUser, role: 'SALES' };

    expect(guard.canActivate(createContext(adminUser))).toBe(true);
    expect(() => guard.canActivate(createContext(salesUser))).toThrow(
      ForbiddenException,
    );
  });

  it('PermissionsGuard valida permissões granulares exigidas', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['finance:write']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const financeUser: IAuthUser = {
      id: '1',
      name: 'Financeiro',
      email: 'f@x.com',
      role: 'FINANCE',
      permissions: ['orders:read', 'finance:read', 'finance:write', 'profile:self'],
      isActive: true,
      isEnvAdmin: false,
      hasPassword: false,
    };
    const catalogUser: IAuthUser = {
      ...financeUser,
      role: 'CATALOG',
      permissions: ['catalog:read', 'catalog:write', 'profile:self'],
    };

    expect(guard.canActivate(createContext(financeUser))).toBe(true);
    expect(() => guard.canActivate(createContext(catalogUser))).toThrow(
      ForbiddenException,
    );
  });
});
