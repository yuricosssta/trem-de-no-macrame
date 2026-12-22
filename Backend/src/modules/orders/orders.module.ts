import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminOrdersController } from 'src/modules/orders/admin-orders.controller';
import { ORDERS_REPOSITORY } from 'src/modules/orders/interfaces/order.interface';
import { OrdersController } from 'src/modules/orders/orders.controller';
import {
  OrdersMongoRepository,
  OrdersUnavailableRepository,
} from 'src/modules/orders/orders.repository';
import { OrdersService } from 'src/modules/orders/orders.service';
import {
  OrderEntity,
  OrderSchema,
} from 'src/modules/orders/schemas/order.schema';

@Module({})
export class OrdersModule {
  static register(withDatabase: boolean): DynamicModule {
    if (!withDatabase) {
      return {
        module: OrdersModule,
        controllers: [OrdersController, AdminOrdersController],
        providers: [
          OrdersService,
          {
            provide: ORDERS_REPOSITORY,
            useClass: OrdersUnavailableRepository,
          },
        ],
        exports: [OrdersService, ORDERS_REPOSITORY],
      };
    }

    return {
      module: OrdersModule,
      imports: [
        MongooseModule.forFeature([
          { name: OrderEntity.name, schema: OrderSchema },
        ]),
      ],
      controllers: [OrdersController, AdminOrdersController],
      providers: [
        OrdersService,
        {
          provide: ORDERS_REPOSITORY,
          useClass: OrdersMongoRepository,
        },
      ],
      exports: [OrdersService, ORDERS_REPOSITORY],
    };
  }
}
