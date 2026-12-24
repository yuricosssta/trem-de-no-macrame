import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
  AdminOrdersQueryDto,
  adminOrdersQuerySchema,
  CancelOrderDto,
  cancelOrderSchema,
  CreateManualOrderDto,
  createManualOrderSchema,
  orderIdParamSchema,
  UpdateOrderStatusDto,
  updateOrderStatusSchema,
} from 'src/modules/orders/dto/order.dto';
import {
  IAdminOrder,
  IAdminOrdersResponse,
} from 'src/modules/orders/interfaces/order.interface';
import { OrdersService } from 'src/modules/orders/orders.service';

@Controller('api/v1/admin/orders')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @RequirePermissions('orders:read')
  async list(
    @Query(new ZodValidationPipe(adminOrdersQuerySchema))
    query: AdminOrdersQueryDto,
  ): Promise<IAdminOrdersResponse> {
    return this.ordersService.listAdminOrders(query);
  }

  @Post('manual')
  @RequirePermissions('orders:write')
  async createManualSale(
    @Body(new ZodValidationPipe(createManualOrderSchema))
    body: CreateManualOrderDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<{ order: IAdminOrder }> {
    const order = await this.ordersService.createManualSale(body, actor);
    return { order };
  }

  @Post(':id/confirm-payment')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('orders:write')
  async confirmPayment(
    @Param('id', new ZodValidationPipe(orderIdParamSchema)) id: string,
  ): Promise<{ order: IAdminOrder }> {
    const order = await this.ordersService.confirmPayment(id);
    return { order };
  }

  @Patch(':id/status')
  @RequirePermissions('orders:write')
  async updateStatus(
    @Param('id', new ZodValidationPipe(orderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateOrderStatusSchema))
    body: UpdateOrderStatusDto,
  ): Promise<{ order: IAdminOrder }> {
    const order = await this.ordersService.updateStatus(id, body);
    return { order };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('orders:write')
  async cancel(
    @Param('id', new ZodValidationPipe(orderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(cancelOrderSchema)) body: CancelOrderDto,
  ): Promise<{ order: IAdminOrder }> {
    const order = await this.ordersService.cancelAdminOrder(id, body.reason);
    return { order };
  }

  @Post('expire-reservations')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('orders:write')
  async expireReservations(): Promise<{
    expiredCount: number;
    codes: string[];
  }> {
    return this.ordersService.expireOverdueReservations();
  }
}
