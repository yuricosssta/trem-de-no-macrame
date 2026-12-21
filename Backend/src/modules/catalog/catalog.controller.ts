import { Controller, Get, Query } from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import {
  CatalogQueryDto,
  catalogQuerySchema,
} from 'src/modules/catalog/dto/catalog-query.dto';
import { CatalogService } from 'src/modules/catalog/catalog.service';
import {
  ICatalogCategory,
  ICatalogCollection,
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

  @Get('categories')
  async getCategories(): Promise<{
    categories: ICatalogCategory[];
    collections: ICatalogCollection[];
  }> {
    return this.catalogService.getTaxonomy();
  }
}
