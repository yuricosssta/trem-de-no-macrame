import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import { AuthService } from 'src/modules/auth/auth.service';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { RequirePermissions } from 'src/modules/auth/decorators/permissions.decorator';
import { Roles } from 'src/modules/auth/decorators/roles.decorator';
import {
  CreateInternalUserDto,
  createInternalUserSchema,
  UpdateInternalUserDto,
  updateInternalUserSchema,
  UpdateInternalUserStatusDto,
  updateInternalUserStatusSchema,
  userIdParamSchema,
} from 'src/modules/auth/dto/auth.dto';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from 'src/modules/auth/guards/permissions.guard';
import { RolesGuard } from 'src/modules/auth/guards/roles.guard';
import {
  IAuthUser,
  IInternalUserItem,
} from 'src/modules/auth/interfaces/auth.interface';

@Controller('api/v1/admin/users')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles('ADMIN')
@RequirePermissions('users:manage')
export class AdminUsersController {
  constructor(private readonly authService: AuthService) {}

  @Get()
  async list(): Promise<{ items: IInternalUserItem[] }> {
    const items = await this.authService.listInternalUsers();
    return { items };
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(createInternalUserSchema))
    body: CreateInternalUserDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<{
    user: IInternalUserItem;
    promotedFromCustomer: boolean;
    inviteSent: boolean;
  }> {
    return this.authService.createInternalUser(body, actor);
  }

  @Patch(':id')
  async update(
    @Param('id', new ZodValidationPipe(userIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateInternalUserSchema))
    body: UpdateInternalUserDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<{ user: IInternalUserItem }> {
    const user = await this.authService.updateInternalUser(id, body, actor);
    return { user };
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id', new ZodValidationPipe(userIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateInternalUserStatusSchema))
    body: UpdateInternalUserStatusDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<{ user: IInternalUserItem }> {
    const user = await this.authService.setInternalUserStatus(
      id,
      body.isActive,
      actor,
    );
    return { user };
  }
}
