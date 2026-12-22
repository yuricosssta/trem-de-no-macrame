import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import { AuthService } from 'src/modules/auth/auth.service';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { RequirePermissions } from 'src/modules/auth/decorators/permissions.decorator';
import {
  SetPasswordDto,
  setPasswordSchema,
  UpdateProfileDto,
  updateProfileSchema,
} from 'src/modules/auth/dto/auth.dto';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from 'src/modules/auth/guards/permissions.guard';
import {
  IAuthTokensResponse,
  IAuthUser,
  IUserProfile,
} from 'src/modules/auth/interfaces/auth.interface';

@Controller('api/v1/users/me')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('profile:self')
export class UsersController {
  constructor(private readonly authService: AuthService) {}

  @Get('profile')
  async getProfile(@CurrentUser() user: IAuthUser): Promise<IUserProfile> {
    return this.authService.getMyProfile(user.id);
  }

  @Patch('profile')
  async updateProfile(
    @CurrentUser() user: IAuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileDto,
  ): Promise<IUserProfile> {
    return this.authService.updateMyProfile(user.id, body);
  }

  @Post('password')
  @HttpCode(HttpStatus.OK)
  async setPassword(
    @CurrentUser() user: IAuthUser,
    @Body(new ZodValidationPipe(setPasswordSchema)) body: SetPasswordDto,
  ): Promise<IAuthTokensResponse> {
    return this.authService.setMyPassword(user.id, body);
  }
}
