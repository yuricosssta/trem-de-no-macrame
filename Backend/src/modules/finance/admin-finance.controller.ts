import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { RequirePermissions } from 'src/modules/auth/decorators/permissions.decorator';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from 'src/modules/auth/guards/permissions.guard';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';
import {
  CancelFinanceEntryDto,
  cancelFinanceEntrySchema,
  CreateManualFinanceEntryDto,
  createManualFinanceEntrySchema,
  financeEntryIdParamSchema,
  FinanceOverviewQueryDto,
  financeOverviewQuerySchema,
} from 'src/modules/finance/dto/finance.dto';
import { FinanceService } from 'src/modules/finance/finance.service';
import {
  IFinanceEntry,
  IFinanceOverviewResponse,
} from 'src/modules/finance/interfaces/finance.interface';

@Controller('api/v1/admin/finance')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminFinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('overview')
  @RequirePermissions('finance:read')
  async getOverview(
    @Query(new ZodValidationPipe(financeOverviewQuerySchema))
    query: FinanceOverviewQueryDto,
  ): Promise<IFinanceOverviewResponse> {
    return this.financeService.getOverview(query);
  }

  @Post('entries')
  @RequirePermissions('finance:write')
  async createEntry(
    @Body(new ZodValidationPipe(createManualFinanceEntrySchema))
    body: CreateManualFinanceEntryDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<{ entry: IFinanceEntry }> {
    const entry = await this.financeService.createManualEntry(body, actor);
    return { entry };
  }

  @Patch('entries/:id/cancel')
  @RequirePermissions('finance:write')
  async cancelEntry(
    @Param('id', new ZodValidationPipe(financeEntryIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(cancelFinanceEntrySchema))
    body: CancelFinanceEntryDto,
  ): Promise<{ entry: IFinanceEntry }> {
    const entry = await this.financeService.cancelManualEntry(id, body.reason);
    return { entry };
  }
}
