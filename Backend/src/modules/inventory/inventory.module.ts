import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ProductEntity,
  ProductSchema,
} from 'src/modules/catalog/schemas/product.schema';
import { AdminInventoryController } from 'src/modules/inventory/admin-inventory.controller';
import { INVENTORY_REPOSITORY } from 'src/modules/inventory/interfaces/inventory.interface';
import { InventoryEventsListener } from 'src/modules/inventory/inventory-events.listener';
import {
  InventoryMongoRepository,
  InventoryUnavailableRepository,
} from 'src/modules/inventory/inventory.repository';
import { InventoryService } from 'src/modules/inventory/inventory.service';
import {
  StockMovementEntity,
  StockMovementSchema,
} from 'src/modules/inventory/schemas/stock-movement.schema';

@Module({})
export class InventoryModule {
  static register(withDatabase: boolean): DynamicModule {
    if (!withDatabase) {
      return {
        global: true,
        module: InventoryModule,
        controllers: [AdminInventoryController],
        providers: [
          InventoryService,
          InventoryEventsListener,
          {
            provide: INVENTORY_REPOSITORY,
            useClass: InventoryUnavailableRepository,
          },
        ],
        exports: [InventoryService, INVENTORY_REPOSITORY],
      };
    }

    return {
      global: true,
      module: InventoryModule,
      imports: [
        MongooseModule.forFeature([
          { name: StockMovementEntity.name, schema: StockMovementSchema },
          { name: ProductEntity.name, schema: ProductSchema },
        ]),
      ],
      controllers: [AdminInventoryController],
      providers: [
        InventoryService,
        InventoryEventsListener,
        {
          provide: INVENTORY_REPOSITORY,
          useClass: InventoryMongoRepository,
        },
      ],
      exports: [InventoryService, INVENTORY_REPOSITORY],
    };
  }
}
