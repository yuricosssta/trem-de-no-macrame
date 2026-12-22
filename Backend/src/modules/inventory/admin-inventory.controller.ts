import {
  Body,
  Controller,
  Get,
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
  CreateManualMovementDto,
  createManualMovementSchema,
  InventoryOverviewQueryDto,
  inventoryOverviewQuerySchema,
  StockMovementsQueryDto,
  stockMovementsQuerySchema,
} from 'src/modules/inventory/dto/inventory.dto';
import { InventoryService } from 'src/modules/inventory/inventory.service';
import {
  IInventoryOverviewResponse,
  IStockMovement,
} from 'src/modules/inventory/interfaces/inventory.interface';

@Controller('api/v1/admin/inventory')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminInventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('overview')
  @RequirePermissions('inventory:read')
  async getOverview(
    @Query(new ZodValidationPipe(inventoryOverviewQuerySchema))
    query: InventoryOverviewQueryDto,
  ): Promise<IInventoryOverviewResponse> {
    return this.inventoryService.getOverview(query.threshold);
  }

  @Get('movements')
  @RequirePermissions('inventory:read')
  async listMovements(
    @Query(new ZodValidationPipe(stockMovementsQuerySchema))
    query: StockMovementsQueryDto,
  ): Promise<{ items: IStockMovement[] }> {
    const items = await this.inventoryService.listMovements(query);
    return { items };
  }

  @Post('movements')
  @RequirePermissions('inventory:write')
  async createMovement(
    @Body(new ZodValidationPipe(createManualMovementSchema))
    body: CreateManualMovementDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<{ movement: IStockMovement }> {
    const movement = await this.inventoryService.recordManualMovement(
      body,
      actor,
    );
    return { movement };
  }
}
