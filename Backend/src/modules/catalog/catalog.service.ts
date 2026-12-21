import { Inject, Injectable } from '@nestjs/common';
import { Precision } from 'src/common/utils/precision.util';
import {
  CATALOG_REPOSITORY,
  ICatalogCategory,
  ICatalogCollection,
  ICatalogRepository,
  IFeaturedCatalogQuery,
  IFeaturedCatalogResponse,
} from 'src/modules/catalog/interfaces/catalog.interface';

@Injectable()
export class CatalogService {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepository: ICatalogRepository,
  ) {}

  async getFeatured(
    query: IFeaturedCatalogQuery = {},
  ): Promise<IFeaturedCatalogResponse> {
    const [{ items, source }, categories, collections] = await Promise.all([
      this.catalogRepository.findFeatured(query),
      this.catalogRepository.getCategories(),
      this.catalogRepository.getCollections(),
    ]);

    const roundedItems = items.map((item) => ({
      ...item,
      basePrice: Precision.round(item.basePrice),
      variants: item.variants.map((variant) => ({
        ...variant,
        price: Precision.round(variant.price),
      })),
    }));

    const minPrice =
      roundedItems.length > 0
        ? Precision.round(
            Math.min(...roundedItems.map((product) => product.basePrice)),
          )
        : 0;

    return {
      items: roundedItems,
      categories,
      collections,
      source,
      totalItems: roundedItems.length,
      minPrice,
    };
  }

  async getTaxonomy(): Promise<{
    categories: ICatalogCategory[];
    collections: ICatalogCollection[];
  }> {
    const [categories, collections] = await Promise.all([
      this.catalogRepository.getCategories(),
      this.catalogRepository.getCollections(),
    ]);
    return { categories, collections };
  }
}
