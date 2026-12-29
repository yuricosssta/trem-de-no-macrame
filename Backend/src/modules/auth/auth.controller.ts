import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import { AuthService } from 'src/modules/auth/auth.service';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import {
  EmailLoginDto,
  emailLoginSchema,
  ForgotPasswordDto,
  forgotPasswordSchema,
  GoogleAuthDto,
  googleAuthSchema,
  RefreshTokenDto,
  refreshTokenSchema,
  ResetPasswordDto,
  resetPasswordSchema,
} from 'src/modules/auth/dto/auth.dto';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import {
  IAuthTokensResponse,
  IAuthUser,
} from 'src/modules/auth/interfaces/auth.interface';

@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('config')
  getConfig(): { googleEnabled: boolean } {
    return this.authService.getPublicConfig();
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  async loginWithGoogle(
    @Body(new ZodValidationPipe(googleAuthSchema)) body: GoogleAuthDto,
  ): Promise<IAuthTokensResponse> {
    return this.authService.loginWithGoogle(body.idToken);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async loginWithEmail(
    @Body(new ZodValidationPipe(emailLoginSchema)) body: EmailLoginDto,
  ): Promise<IAuthTokensResponse> {
    return this.authService.loginWithEmailPassword(body.email, body.password);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenDto,
  ): Promise<IAuthTokensResponse> {
    return this.authService.refreshSession(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: IAuthUser): Promise<{ success: true }> {
    return this.authService.logout(user.id);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: IAuthUser): Promise<{ user: IAuthUser }> {
    const currentUser = await this.authService.getCurrentUser(user.id);
    return { user: currentUser };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    return this.authService.requestPasswordReset(body.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto,
  ): Promise<{ message: string }> {
    return this.authService.resetPassword(body.token, body.newPassword);
  }
}
