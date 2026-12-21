import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CatalogController } from 'src/modules/catalog/catalog.controller';
import {
  CatalogFallbackRepository,
  CatalogMongoRepository,
} from 'src/modules/catalog/catalog.repository';
import { CatalogService } from 'src/modules/catalog/catalog.service';
import { CATALOG_REPOSITORY } from 'src/modules/catalog/interfaces/catalog.interface';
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
        controllers: [CatalogController],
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
        ]),
      ],
      controllers: [CatalogController],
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
