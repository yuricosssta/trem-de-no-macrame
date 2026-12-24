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
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { IAuthUser } from 'src/modules/auth/interfaces/auth.interface';
import {
  CancelOrderDto,
  cancelOrderSchema,
  CreateStorefrontOrderDto,
  createStorefrontOrderSchema,
  orderIdParamSchema,
} from 'src/modules/orders/dto/order.dto';
import { IOrder } from 'src/modules/orders/interfaces/order.interface';
import { OrdersService } from 'src/modules/orders/orders.service';

@Controller('api/v1/orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(createStorefrontOrderSchema))
    body: CreateStorefrontOrderDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<{ order: IOrder }> {
    const order = await this.ordersService.createStorefrontOrder(body, user);
    return { order };
  }

  @Get('me')
  async listMyOrders(
    @CurrentUser() user: IAuthUser,
  ): Promise<{ items: IOrder[] }> {
    const items = await this.ordersService.listMyOrders(user.id);
    return { items };
  }

  @Patch('me/:id/cancel')
  async cancelMyOrder(
    @Param('id', new ZodValidationPipe(orderIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(cancelOrderSchema)) body: CancelOrderDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<{ order: IOrder }> {
    const order = await this.ordersService.cancelMyOrder(
      id,
      body.reason,
      user,
    );
    return { order };
  }
}
