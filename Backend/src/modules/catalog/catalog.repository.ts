import {
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { BaseRepository } from 'src/common/repositories/base.repository';
import { toObjectId } from 'src/common/utils/object-id.util';
import { Precision } from 'src/common/utils/precision.util';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
} from 'src/modules/catalog/catalog.seed';
import {
  IAdminCatalogProduct,
  ICatalogCategory,
  ICatalogCollection,
  ICatalogProduct,
  ICatalogRepository,
  ICreateCategoryRecord,
  ICreateCollectionRecord,
  ICreateProductRecord,
  IFeaturedCatalogQuery,
  IUpdateCategoryRecord,
  IUpdateCollectionRecord,
  IUpdateProductRecord,
} from 'src/modules/catalog/interfaces/catalog.interface';
import { CategoryEntity } from 'src/modules/catalog/schemas/category.schema';
import { CollectionEntity } from 'src/modules/catalog/schemas/collection.schema';
import { ProductEntity } from 'src/modules/catalog/schemas/product.schema';

const DB_UNAVAILABLE_MESSAGE =
  'Banco de dados indisponível. Configure MONGODB_URI para gerenciar o catálogo.';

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

function toPublicProduct(doc: ProductEntity): ICatalogProduct {
  return {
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
    illustrationKey: doc.illustrationKey ?? 'cachepo-cascata',
    basePrice: Precision.round(doc.basePrice),
    isStartingPrice: doc.isStartingPrice,
    composition: doc.composition,
    dimensions: doc.dimensions,
    materials: doc.materials ?? [],
    images: (doc.images ?? []).map((img) => ({
      key: img.key,
      url: img.url,
      alt: img.alt,
      isPrimary: Boolean(img.isPrimary),
      colorKey: img.colorKey,
      provider: img.provider ?? 'r2',
    })),
    swatches: (doc.swatches ?? []).map((swatch) => ({
      key: swatch.key,
      label: swatch.label,
    })),
    variants: (doc.variants ?? []).map((variant) => ({
      sku: variant.sku,
      colorKey: variant.colorKey,
      colorLabel: variant.colorLabel,
      kitSize: variant.kitSize,
      price: Precision.round(variant.price),
      currentStock: variant.currentStock,
      isAvailable: variant.isAvailable,
    })),
    artisanNotes: doc.artisanNotes ?? [],
    isActive: doc.isActive,
    currentStock: doc.currentStock,
  };
}

function toAdminProduct(doc: ProductEntity): IAdminCatalogProduct {
  const pub = toPublicProduct(doc);
  return {
    ...pub,
    variants: (doc.variants ?? []).map((variant) => {
      const price = Precision.round(variant.price);
      const unitCost = Precision.round(variant.unitCost ?? 0);
      return {
        sku: variant.sku,
        colorKey: variant.colorKey,
        colorLabel: variant.colorLabel,
        kitSize: variant.kitSize,
        price,
        unitCost,
        unitMargin: Precision.subtract(price, unitCost),
        currentStock: variant.currentStock,
        isAvailable: variant.isAvailable,
      };
    }),
    createdAt: doc.createdAt?.toISOString(),
    updatedAt: doc.updatedAt?.toISOString(),
  };
}

function toCategoryDto(doc: CategoryEntity): ICatalogCategory {
  return {
    id: String(doc._id),
    slug: doc.slug,
    label: doc.label,
    description: doc.description,
    sortOrder: doc.sortOrder ?? 0,
    isActive: doc.isActive,
  };
}

function toCollectionDto(doc: CollectionEntity): ICatalogCollection {
  return {
    id: String(doc._id),
    slug: doc.slug,
    label: doc.label,
    description: doc.description,
    isFeatured: Boolean(doc.isFeatured),
    isActive: doc.isActive,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

@Injectable()
export class CatalogMongoRepository
  extends BaseRepository<ProductEntity>
  implements ICatalogRepository
{
  constructor(
    @InjectModel(ProductEntity.name) model: Model<ProductEntity>,
    @InjectModel(CategoryEntity.name)
    private readonly categoryModel: Model<CategoryEntity>,
    @InjectModel(CollectionEntity.name)
    private readonly collectionModel: Model<CollectionEntity>,
  ) {
    super(model);
  }

  private assertConnected(): void {
    if (this.model.db.readyState !== 1) {
      throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
    }
  }

  private async ensureDefaultTaxonomy(): Promise<void> {
    if (this.model.db.readyState !== 1) {
      return;
    }

    const [catCount, colCount] = await Promise.all([
      this.categoryModel.countDocuments({}).exec(),
      this.collectionModel.countDocuments({}).exec(),
    ]);

    if (catCount === 0) {
      await Promise.all(
        SEED_CATEGORIES.map((category) =>
          this.categoryModel
            .updateOne(
              { slug: category.slug } as QueryFilter<CategoryEntity>,
              {
                $setOnInsert: {
                  slug: category.slug,
                  label: category.label,
                  description: category.description,
                  sortOrder: category.sortOrder,
                  isActive: true,
                },
              },
              { upsert: true },
            )
            .exec(),
        ),
      );
    }

    if (colCount === 0) {
      await Promise.all(
        SEED_COLLECTIONS.map((collection) =>
          this.collectionModel
            .updateOne(
              { slug: collection.slug } as QueryFilter<CollectionEntity>,
              {
                $setOnInsert: {
                  slug: collection.slug,
                  label: collection.label,
                  description: collection.description,
                  isFeatured: collection.isFeatured,
                  isActive: true,
                },
              },
              { upsert: true },
            )
            .exec(),
        ),
      );
    }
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
      const totalProducts = await this.model.countDocuments({}).exec();
      if (totalProducts === 0) {
        return {
          items: filterSeedProducts(query),
          source: 'seed_fallback',
        };
      }
      return { items: [], source: 'mongodb' };
    }

    return {
      items: docs.map(toPublicProduct),
      source: 'mongodb',
    };
  }

  async findBySlug(slug: string): Promise<ICatalogProduct | null> {
    const normalized = slug.trim().toLowerCase();
    if (this.model.db.readyState !== 1) {
      return (
        SEED_PRODUCTS.find((p) => p.isActive && p.slug === normalized) ?? null
      );
    }

    const doc = await this.model
      .findOne({ slug: normalized, isActive: true } as QueryFilter<ProductEntity>)
      .exec();

    if (doc) {
      return toPublicProduct(doc);
    }

    const totalProducts = await this.model.countDocuments({}).exec();
    if (totalProducts === 0) {
      return (
        SEED_PRODUCTS.find((p) => p.isActive && p.slug === normalized) ?? null
      );
    }

    return null;
  }

  async getCategories(): Promise<ICatalogCategory[]> {
    if (this.model.db.readyState !== 1) {
      return SEED_CATEGORIES;
    }
    await this.ensureDefaultTaxonomy();
    const docs = await this.categoryModel
      .find({ isActive: true } as QueryFilter<CategoryEntity>)
      .sort({ sortOrder: 1, label: 1 })
      .exec();
    return docs.map(toCategoryDto);
  }

  async getCollections(): Promise<ICatalogCollection[]> {
    if (this.model.db.readyState !== 1) {
      return SEED_COLLECTIONS;
    }
    await this.ensureDefaultTaxonomy();
    const docs = await this.collectionModel
      .find({ isActive: true } as QueryFilter<CollectionEntity>)
      .sort({ isFeatured: -1, label: 1 })
      .exec();
    return docs.map(toCollectionDto);
  }

  async findAllAdminProducts(): Promise<IAdminCatalogProduct[]> {
    this.assertConnected();
    const docs = await this.model
      .find({} as QueryFilter<ProductEntity>)
      .sort({ isActive: -1, createdAt: -1 })
      .exec();
    return docs.map(toAdminProduct);
  }

  async findAdminProductById(id: string): Promise<IAdminCatalogProduct | null> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const doc = await this.model.findById(objectId).exec();
    return doc ? toAdminProduct(doc) : null;
  }

  async createProduct(
    input: ICreateProductRecord,
  ): Promise<IAdminCatalogProduct> {
    this.assertConnected();
    try {
      const created = await this.model.create(input);
      return toAdminProduct(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          `Já existe um produto cadastrado com o slug "${input.slug}".`,
        );
      }
      throw error;
    }
  }

  async updateProduct(
    id: string,
    input: IUpdateProductRecord,
  ): Promise<IAdminCatalogProduct> {
    this.assertConnected();
    const objectId = toObjectId(id);
    try {
      const updated = await this.model
        .findByIdAndUpdate(objectId, { $set: input }, { new: true })
        .exec();
      if (!updated) {
        throw new NotFoundException(
          `Produto não encontrado para o ID "${objectId.toHexString()}".`,
        );
      }
      return toAdminProduct(updated);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          'Já existe outro produto cadastrado com este slug.',
        );
      }
      throw error;
    }
  }

  async softDeleteProduct(id: string): Promise<IAdminCatalogProduct> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const entity = await this.model.findById(objectId).exec();
    if (!entity) {
      throw new NotFoundException(
        `Produto não encontrado para o ID "${objectId.toHexString()}".`,
      );
    }
    const totalReserved = (entity.variants ?? []).reduce(
      (acc, variant) => Precision.add(acc, variant.reservedStock ?? 0),
      0,
    );
    if (totalReserved > 0) {
      throw new ConflictException(
        `Não é possível inativar o produto enquanto houver ${totalReserved} unidade(s) reservada(s) em pedidos.`,
      );
    }
    const updated = await this.softDelete(id, { requireZeroStock: true });
    return toAdminProduct(updated);
  }

  async reactivateProduct(id: string): Promise<IAdminCatalogProduct> {
    this.assertConnected();
    return this.updateProduct(id, { isActive: true });
  }

  async listCategories(options?: {
    includeInactive?: boolean;
  }): Promise<ICatalogCategory[]> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    const filter: QueryFilter<CategoryEntity> = options?.includeInactive
      ? {}
      : { isActive: true };
    const docs = await this.categoryModel
      .find(filter)
      .sort({ isActive: -1, sortOrder: 1, label: 1 })
      .exec();
    return docs.map(toCategoryDto);
  }

  async findCategoryById(id: string): Promise<ICatalogCategory | null> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    const objectId = toObjectId(id);
    const doc = await this.categoryModel.findById(objectId).exec();
    return doc ? toCategoryDto(doc) : null;
  }

  async findCategoryBySlug(slug: string): Promise<ICatalogCategory | null> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    const doc = await this.categoryModel
      .findOne({ slug: slug.trim().toLowerCase() } as QueryFilter<CategoryEntity>)
      .exec();
    return doc ? toCategoryDto(doc) : null;
  }

  async createCategory(
    input: ICreateCategoryRecord,
  ): Promise<ICatalogCategory> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    try {
      const created = await this.categoryModel.create({
        ...input,
        isActive: true,
      });
      return toCategoryDto(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          `Já existe uma categoria com o slug "${input.slug}".`,
        );
      }
      throw error;
    }
  }

  async updateCategory(
    id: string,
    input: IUpdateCategoryRecord,
  ): Promise<ICatalogCategory> {
    this.assertConnected();
    const objectId = toObjectId(id);
    try {
      const updated = await this.categoryModel
        .findByIdAndUpdate(objectId, { $set: input }, { new: true })
        .exec();
      if (!updated) {
        throw new NotFoundException('Categoria não encontrada.');
      }
      return toCategoryDto(updated);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          'Já existe outra categoria com este slug.',
        );
      }
      throw error;
    }
  }

  async softDeleteCategory(id: string): Promise<ICatalogCategory> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const updated = await this.categoryModel
      .findByIdAndUpdate(objectId, { $set: { isActive: false } }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    return toCategoryDto(updated);
  }

  async reactivateCategory(id: string): Promise<ICatalogCategory> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const updated = await this.categoryModel
      .findByIdAndUpdate(objectId, { $set: { isActive: true } }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    return toCategoryDto(updated);
  }

  async listCollections(options?: {
    includeInactive?: boolean;
  }): Promise<ICatalogCollection[]> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    const filter: QueryFilter<CollectionEntity> = options?.includeInactive
      ? {}
      : { isActive: true };
    const docs = await this.collectionModel
      .find(filter)
      .sort({ isActive: -1, isFeatured: -1, label: 1 })
      .exec();
    return docs.map(toCollectionDto);
  }

  async findCollectionById(id: string): Promise<ICatalogCollection | null> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    const objectId = toObjectId(id);
    const doc = await this.collectionModel.findById(objectId).exec();
    return doc ? toCollectionDto(doc) : null;
  }

  async findCollectionBySlug(slug: string): Promise<ICatalogCollection | null> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    const doc = await this.collectionModel
      .findOne({ slug: slug.trim().toLowerCase() } as QueryFilter<CollectionEntity>)
      .exec();
    return doc ? toCollectionDto(doc) : null;
  }

  async createCollection(
    input: ICreateCollectionRecord,
  ): Promise<ICatalogCollection> {
    this.assertConnected();
    await this.ensureDefaultTaxonomy();
    try {
      const created = await this.collectionModel.create({
        ...input,
        isActive: true,
      });
      return toCollectionDto(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          `Já existe uma coleção com o slug "${input.slug}".`,
        );
      }
      throw error;
    }
  }

  async updateCollection(
    id: string,
    input: IUpdateCollectionRecord,
  ): Promise<ICatalogCollection> {
    this.assertConnected();
    const objectId = toObjectId(id);
    try {
      const updated = await this.collectionModel
        .findByIdAndUpdate(objectId, { $set: input }, { new: true })
        .exec();
      if (!updated) {
        throw new NotFoundException('Coleção não encontrada.');
      }
      return toCollectionDto(updated);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('Já existe outra coleção com este slug.');
      }
      throw error;
    }
  }

  async softDeleteCollection(id: string): Promise<ICatalogCollection> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const updated = await this.collectionModel
      .findByIdAndUpdate(objectId, { $set: { isActive: false } }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('Coleção não encontrada.');
    }
    return toCollectionDto(updated);
  }

  async reactivateCollection(id: string): Promise<ICatalogCollection> {
    this.assertConnected();
    const objectId = toObjectId(id);
    const updated = await this.collectionModel
      .findByIdAndUpdate(objectId, { $set: { isActive: true } }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('Coleção não encontrada.');
    }
    return toCollectionDto(updated);
  }

  async countActiveProductsByCategorySlug(slug: string): Promise<number> {
    this.assertConnected();
    return this.model
      .countDocuments({
        categorySlug: slug.trim().toLowerCase(),
        isActive: true,
      } as QueryFilter<ProductEntity>)
      .exec();
  }

  async countActiveProductsByCollectionSlug(slug: string): Promise<number> {
    this.assertConnected();
    return this.model
      .countDocuments({
        collectionSlug: slug.trim().toLowerCase(),
        isActive: true,
      } as QueryFilter<ProductEntity>)
      .exec();
  }
}

@Injectable()
export class CatalogFallbackRepository implements ICatalogRepository {
  constructor(@Optional() _unused?: never) {}

  private fail(): never {
    throw new ServiceUnavailableException(DB_UNAVAILABLE_MESSAGE);
  }

  async findFeatured(query: IFeaturedCatalogQuery): Promise<{
    items: ICatalogProduct[];
    source: 'mongodb' | 'seed_fallback';
  }> {
    return {
      items: filterSeedProducts(query),
      source: 'seed_fallback',
    };
  }

  async findBySlug(slug: string): Promise<ICatalogProduct | null> {
    const normalized = slug.trim().toLowerCase();
    return (
      SEED_PRODUCTS.find((p) => p.isActive && p.slug === normalized) ?? null
    );
  }

  async getCategories(): Promise<ICatalogCategory[]> {
    return SEED_CATEGORIES;
  }

  async getCollections(): Promise<ICatalogCollection[]> {
    return SEED_COLLECTIONS;
  }

  async findAllAdminProducts(): Promise<IAdminCatalogProduct[]> {
    return this.fail();
  }

  async findAdminProductById(): Promise<IAdminCatalogProduct | null> {
    return this.fail();
  }

  async createProduct(): Promise<IAdminCatalogProduct> {
    return this.fail();
  }

  async updateProduct(): Promise<IAdminCatalogProduct> {
    return this.fail();
  }

  async softDeleteProduct(): Promise<IAdminCatalogProduct> {
    return this.fail();
  }

  async reactivateProduct(): Promise<IAdminCatalogProduct> {
    return this.fail();
  }

  async listCategories(): Promise<ICatalogCategory[]> {
    return this.fail();
  }

  async findCategoryById(): Promise<ICatalogCategory | null> {
    return this.fail();
  }

  async findCategoryBySlug(): Promise<ICatalogCategory | null> {
    return this.fail();
  }

  async createCategory(): Promise<ICatalogCategory> {
    return this.fail();
  }

  async updateCategory(): Promise<ICatalogCategory> {
    return this.fail();
  }

  async softDeleteCategory(): Promise<ICatalogCategory> {
    return this.fail();
  }

  async reactivateCategory(): Promise<ICatalogCategory> {
    return this.fail();
  }

  async listCollections(): Promise<ICatalogCollection[]> {
    return this.fail();
  }

  async findCollectionById(): Promise<ICatalogCollection | null> {
    return this.fail();
  }

  async findCollectionBySlug(): Promise<ICatalogCollection | null> {
    return this.fail();
  }

  async createCollection(): Promise<ICatalogCollection> {
    return this.fail();
  }

  async updateCollection(): Promise<ICatalogCollection> {
    return this.fail();
  }

  async softDeleteCollection(): Promise<ICatalogCollection> {
    return this.fail();
  }

  async reactivateCollection(): Promise<ICatalogCollection> {
    return this.fail();
  }

  async countActiveProductsByCategorySlug(): Promise<number> {
    return this.fail();
  }

  async countActiveProductsByCollectionSlug(): Promise<number> {
    return this.fail();
  }
}
