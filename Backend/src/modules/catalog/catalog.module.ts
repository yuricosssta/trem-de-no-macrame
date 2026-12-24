import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminCatalogController } from 'src/modules/catalog/admin-catalog.controller';
import { CatalogController } from 'src/modules/catalog/catalog.controller';
import {
  CatalogFallbackRepository,
  CatalogMongoRepository,
} from 'src/modules/catalog/catalog.repository';
import { CatalogService } from 'src/modules/catalog/catalog.service';
import { CATALOG_REPOSITORY } from 'src/modules/catalog/interfaces/catalog.interface';
import {
  CategoryEntity,
  CategorySchema,
} from 'src/modules/catalog/schemas/category.schema';
import {
  CollectionEntity,
  CollectionSchema,
} from 'src/modules/catalog/schemas/collection.schema';
import {
  ProductEntity,
  ProductSchema,
} from 'src/modules/catalog/schemas/product.schema';

@Module({})
export class CatalogModule {
  static register(withDatabase: boolean): DynamicModule {
    if (!withDatabase) {
      return {
        module: CatalogModule,
        controllers: [CatalogController, AdminCatalogController],
        providers: [
          CatalogService,
          {
            provide: CATALOG_REPOSITORY,
            useClass: CatalogFallbackRepository,
          },
        ],
        exports: [CatalogService],
      };
    }

    return {
      module: CatalogModule,
      imports: [
        MongooseModule.forFeature([
          { name: ProductEntity.name, schema: ProductSchema },
          { name: CategoryEntity.name, schema: CategorySchema },
          { name: CollectionEntity.name, schema: CollectionSchema },
        ]),
      ],
      controllers: [CatalogController, AdminCatalogController],
      providers: [
        CatalogService,
        {
          provide: CATALOG_REPOSITORY,
          useClass: CatalogMongoRepository,
        },
      ],
      exports: [CatalogService],
    };
  }
}
