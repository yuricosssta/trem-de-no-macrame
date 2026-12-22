import { Controller, Get, Param, Query } from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import {
  CatalogQueryDto,
  catalogQuerySchema,
} from 'src/modules/catalog/dto/catalog-query.dto';
import { slugSchema } from 'src/modules/catalog/dto/catalog-admin.dto';
import { CatalogService } from 'src/modules/catalog/catalog.service';
import {
  ICatalogCategory,
  ICatalogCollection,
  ICatalogProduct,
  IFeaturedCatalogResponse,
} from 'src/modules/catalog/interfaces/catalog.interface';

@Controller('api/v1/catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('featured')
  async getFeatured(
    @Query(new ZodValidationPipe(catalogQuerySchema)) query: CatalogQueryDto,
  ): Promise<IFeaturedCatalogResponse> {
    return this.catalogService.getFeatured(query);
  }

  @Get('products/:slug')
  async getProductBySlug(
    @Param('slug', new ZodValidationPipe(slugSchema)) slug: string,
  ): Promise<ICatalogProduct> {
    return this.catalogService.getProductBySlug(slug);
  }

  @Get('categories')
  async getCategories(): Promise<{
    categories: ICatalogCategory[];
    collections: ICatalogCollection[];
  }> {
    return this.catalogService.getTaxonomy();
  }
}
