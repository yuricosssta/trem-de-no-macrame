import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import {
  IAuthenticatedRequest,
  IAuthUser,
} from 'src/modules/auth/interfaces/auth.interface';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IAuthUser => {
    const request = ctx.switchToHttp().getRequest<IAuthenticatedRequest>();
    if (!request.user) {
      throw new UnauthorizedException('Usuário não autenticado.');
    }
    return request.user;
  },
);
