import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { BaseRepository } from 'src/common/repositories/base.repository';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
} from 'src/modules/catalog/catalog.seed';
import {
  ICatalogCategory,
  ICatalogCollection,
  ICatalogProduct,
  ICatalogRepository,
  IFeaturedCatalogQuery,
} from 'src/modules/catalog/interfaces/catalog.interface';
import { ProductEntity } from 'src/modules/catalog/schemas/product.schema';

function filterSeedProducts(query: IFeaturedCatalogQuery): ICatalogProduct[] {
  return SEED_PRODUCTS.filter((product) => {
    if (!product.isActive) return false;
    if (query.category && product.categorySlug !== query.category) return false;
    if (query.collection && product.collectionSlug !== query.collection) {
      return false;
    }
    return true;
  });
}

@Injectable()
export class CatalogMongoRepository
  extends BaseRepository<ProductEntity>
  implements ICatalogRepository
{
  constructor(
    @InjectModel(ProductEntity.name) model: Model<ProductEntity>,
  ) {
    super(model);
  }

  async findFeatured(query: IFeaturedCatalogQuery): Promise<{
    items: ICatalogProduct[];
    source: 'mongodb' | 'seed_fallback';
  }> {
    if (this.model.db.readyState !== 1) {
      return {
        items: filterSeedProducts(query),
        source: 'seed_fallback',
      };
    }

    const filter: QueryFilter<ProductEntity> = { isActive: true };
    if (query.category) {
      filter.categorySlug = query.category;
    }
    if (query.collection) {
      filter.collectionSlug = query.collection;
    }

    const docs = await this.findAllActive(filter);
    if (docs.length === 0) {
      return {
        items: filterSeedProducts(query),
        source: 'seed_fallback',
      };
    }

    return {
      items: docs.map((doc) => ({
        id: String(doc._id),
        slug: doc.slug,
        categorySlug: doc.categorySlug,
        categoryLabel: doc.categoryLabel,
        typeLabel: doc.typeLabel,
        name: doc.name,
        subtitle: doc.subtitle,
        collectionSlug: doc.collectionSlug,
        collectionLabel: doc.collectionLabel,
        variationType: doc.variationType,
        badgeLabel: doc.badgeLabel,
        illustrationKey: doc.illustrationKey,
        basePrice: doc.basePrice,
        isStartingPrice: doc.isStartingPrice,
        composition: doc.composition,
        dimensions: doc.dimensions,
        materials: doc.materials,
        swatches: doc.swatches,
        variants: doc.variants,
        artisanNotes: doc.artisanNotes,
        isActive: doc.isActive,
        currentStock: doc.currentStock,
      })),
      source: 'mongodb',
    };
  }

  async getCategories(): Promise<ICatalogCategory[]> {
    return SEED_CATEGORIES;
  }

  async getCollections(): Promise<ICatalogCollection[]> {
    return SEED_COLLECTIONS;
  }
}

@Injectable()
export class CatalogFallbackRepository implements ICatalogRepository {
  constructor(@Optional() _unused?: never) {}

  async findFeatured(query: IFeaturedCatalogQuery): Promise<{
    items: ICatalogProduct[];
    source: 'mongodb' | 'seed_fallback';
  }> {
    return {
      items: filterSeedProducts(query),
      source: 'seed_fallback',
    };
  }

  async getCategories(): Promise<ICatalogCategory[]> {
    return SEED_CATEGORIES;
  }

  async getCollections(): Promise<ICatalogCollection[]> {
    return SEED_COLLECTIONS;
  }
}
