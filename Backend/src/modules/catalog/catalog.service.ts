import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Precision } from 'src/common/utils/precision.util';
import {
  IStorageProvider,
  IUploadObjectResult,
  STORAGE_PROVIDER,
} from 'src/infrastructure/storage/storage-provider.interface';
import {
  CreateCategoryDto,
  CreateCollectionDto,
  CreateProductDto,
  UpdateCategoryDto,
  UpdateCollectionDto,
  UpdateProductDto,
  UploadMediaDto,
} from 'src/modules/catalog/dto/catalog-admin.dto';
import {
  CATALOG_REPOSITORY,
  IAdminCatalogProduct,
  IAdminTaxonomyResponse,
  ICatalogCategory,
  ICatalogCollection,
  ICatalogProduct,
  ICatalogProductImage,
  ICatalogRepository,
  ICatalogSwatch,
  ICreateProductVariantRecord,
  IFeaturedCatalogQuery,
  IFeaturedCatalogResponse,
  IUpdateProductRecord,
} from 'src/modules/catalog/interfaces/catalog.interface';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MIME_TO_EXT: Record<UploadMediaDto['contentType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function deriveSwatches(
  variants: Array<{ colorKey: ICatalogSwatch['key']; colorLabel: string }>,
): ICatalogSwatch[] {
  const seen = new Set<string>();
  const swatches: ICatalogSwatch[] = [];
  for (const variant of variants) {
    if (seen.has(variant.colorKey)) continue;
    seen.add(variant.colorKey);
    swatches.push({
      key: variant.colorKey,
      label: variant.colorLabel,
    });
  }
  return swatches;
}

function normalizeImages(
  images: ICatalogProductImage[],
): ICatalogProductImage[] {
  if (images.length === 0) return [];
  const primaryIndex = images.findIndex((img) => img.isPrimary);
  const chosenPrimary = primaryIndex >= 0 ? primaryIndex : 0;
  return images.map((img, index) => ({
    ...img,
    isPrimary: index === chosenPrimary,
  }));
}

function normalizeVariants(
  variants: ICreateProductVariantRecord[],
): {
  normalized: ICreateProductVariantRecord[];
  basePrice: number;
  isStartingPrice: boolean;
  totalStock: number;
} {
  const normalized = variants.map((variant) => ({
    ...variant,
    price: Precision.round(variant.price),
    unitCost: Precision.round(variant.unitCost ?? 0),
    currentStock: Math.trunc(variant.currentStock),
    isAvailable: variant.currentStock > 0 ? variant.isAvailable : false,
  }));

  let totalStock = 0;
  let minPrice = normalized[0]?.price ?? 0;
  let maxPrice = normalized[0]?.price ?? 0;

  for (const variant of normalized) {
    totalStock = Precision.add(totalStock, variant.currentStock);
    if (variant.price < minPrice) minPrice = variant.price;
    if (variant.price > maxPrice) maxPrice = variant.price;
  }

  return {
    normalized,
    basePrice: Precision.round(minPrice),
    isStartingPrice: maxPrice > minPrice,
    totalStock: Math.trunc(totalStock),
  };
}

function roundPublicProduct(item: ICatalogProduct): ICatalogProduct {
  return {
    ...item,
    basePrice: Precision.round(item.basePrice),
    variants: item.variants.map((variant) => ({
      sku: variant.sku,
      colorKey: variant.colorKey,
      colorLabel: variant.colorLabel,
      kitSize: variant.kitSize,
      price: Precision.round(variant.price),
      currentStock: variant.currentStock,
      isAvailable: variant.isAvailable,
    })),
  };
}

@Injectable()
export class CatalogService {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepository: ICatalogRepository,
    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: IStorageProvider,
  ) {}

  async getFeatured(
    query: IFeaturedCatalogQuery = {},
  ): Promise<IFeaturedCatalogResponse> {
    const [{ items, source }, categories, collections] = await Promise.all([
      this.catalogRepository.findFeatured(query),
      this.catalogRepository.getCategories(),
      this.catalogRepository.getCollections(),
    ]);

    const roundedItems = items.map(roundPublicProduct);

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

  async getProductBySlug(slug: string): Promise<ICatalogProduct> {
    const product = await this.catalogRepository.findBySlug(slug);
    if (!product) {
      throw new NotFoundException(`Produto não encontrado para "${slug}".`);
    }
    return roundPublicProduct(product);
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

  async listAdminProducts(): Promise<IAdminCatalogProduct[]> {
    return this.catalogRepository.findAllAdminProducts();
  }

  async listAdminTaxonomy(): Promise<IAdminTaxonomyResponse> {
    const [categories, collections] = await Promise.all([
      this.catalogRepository.listCategories({ includeInactive: true }),
      this.catalogRepository.listCollections({ includeInactive: true }),
    ]);
    return { categories, collections };
  }

  async createProduct(dto: CreateProductDto): Promise<IAdminCatalogProduct> {
    const [category, collection] = await Promise.all([
      this.catalogRepository.findCategoryBySlug(dto.categorySlug),
      this.catalogRepository.findCollectionBySlug(dto.collectionSlug),
    ]);

    if (!category || !category.isActive) {
      throw new BadRequestException(
        `Categoria "${dto.categorySlug}" não encontrada ou inativa.`,
      );
    }

    if (!collection || !collection.isActive) {
      throw new BadRequestException(
        `Coleção "${dto.collectionSlug}" não encontrada ou inativa.`,
      );
    }

    const { normalized, basePrice, isStartingPrice, totalStock } =
      normalizeVariants(dto.variants);
    const swatches = deriveSwatches(normalized);
    const images = normalizeImages(dto.images);

    return this.catalogRepository.createProduct({
      slug: dto.slug,
      categorySlug: category.slug,
      categoryLabel: category.label,
      typeLabel: dto.typeLabel,
      name: dto.name,
      subtitle: dto.subtitle,
      collectionSlug: collection.slug,
      collectionLabel: collection.label.startsWith('coleção ')
        ? collection.label
        : `coleção ${collection.label}`,
      variationType: dto.variationType,
      badgeLabel: dto.badgeLabel,
      illustrationKey: dto.illustrationKey,
      basePrice,
      isStartingPrice,
      composition: dto.composition,
      dimensions: dto.dimensions,
      materials: dto.materials,
      images,
      swatches,
      variants: normalized,
      artisanNotes: dto.artisanNotes,
      currentStock: totalStock,
      isActive: true,
    });
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
  ): Promise<IAdminCatalogProduct> {
    const existing = await this.catalogRepository.findAdminProductById(id);
    if (!existing) {
      throw new NotFoundException('Produto não encontrado.');
    }

    const payload: IUpdateProductRecord = {};

    if (dto.slug !== undefined) payload.slug = dto.slug;
    if (dto.typeLabel !== undefined) payload.typeLabel = dto.typeLabel;
    if (dto.name !== undefined) payload.name = dto.name;
    if (dto.subtitle !== undefined) payload.subtitle = dto.subtitle;
    if (dto.variationType !== undefined) {
      payload.variationType = dto.variationType;
    }
    if (dto.badgeLabel !== undefined) payload.badgeLabel = dto.badgeLabel;
    if (dto.illustrationKey !== undefined) {
      payload.illustrationKey = dto.illustrationKey;
    }
    if (dto.composition !== undefined) payload.composition = dto.composition;
    if (dto.dimensions !== undefined) payload.dimensions = dto.dimensions;
    if (dto.materials !== undefined) payload.materials = dto.materials;
    if (dto.artisanNotes !== undefined) payload.artisanNotes = dto.artisanNotes;
    if (dto.images !== undefined) payload.images = normalizeImages(dto.images);

    if (dto.categorySlug !== undefined) {
      const category = await this.catalogRepository.findCategoryBySlug(
        dto.categorySlug,
      );
      if (!category || !category.isActive) {
        throw new BadRequestException(
          `Categoria "${dto.categorySlug}" não encontrada ou inativa.`,
        );
      }
      payload.categorySlug = category.slug;
      payload.categoryLabel = category.label;
    }

    if (dto.collectionSlug !== undefined) {
      const collection = await this.catalogRepository.findCollectionBySlug(
        dto.collectionSlug,
      );
      if (!collection || !collection.isActive) {
        throw new BadRequestException(
          `Coleção "${dto.collectionSlug}" não encontrada ou inativa.`,
        );
      }
      payload.collectionSlug = collection.slug;
      payload.collectionLabel = collection.label.startsWith('coleção ')
        ? collection.label
        : `coleção ${collection.label}`;
    }

    const effectiveVariationType = dto.variationType ?? existing.variationType;
    const effectiveVariants = dto.variants ?? existing.variants;

    if (dto.variants !== undefined || dto.variationType !== undefined) {
      if (effectiveVariationType === 'unique') {
        if (effectiveVariants.length !== 1) {
          throw new BadRequestException(
            'Produtos do tipo "peça única" devem ter exatamente 1 variante.',
          );
        }
        if (effectiveVariants[0].currentStock > 1) {
          throw new BadRequestException(
            'Produtos do tipo "peça única" podem ter no máximo 1 unidade em estoque.',
          );
        }
      }

      if (effectiveVariationType === 'composite_matrix') {
        const missingKit = effectiveVariants.some(
          (v) => typeof v.kitSize !== 'number' || v.kitSize < 2,
        );
        if (missingKit) {
          throw new BadRequestException(
            'Produtos com matriz cor × kit exigem tamanho do kit (>= 2) em todas as variantes.',
          );
        }
      }
    }

    if (dto.variants !== undefined) {
      const { normalized, basePrice, isStartingPrice, totalStock } =
        normalizeVariants(dto.variants);
      payload.variants = normalized;
      payload.swatches = deriveSwatches(normalized);
      payload.basePrice = basePrice;
      payload.isStartingPrice = isStartingPrice;
      payload.currentStock = totalStock;
    }

    return this.catalogRepository.updateProduct(id, payload);
  }

  async setProductStatus(
    id: string,
    isActive: boolean,
  ): Promise<IAdminCatalogProduct> {
    if (isActive) {
      return this.catalogRepository.reactivateProduct(id);
    }
    return this.catalogRepository.softDeleteProduct(id);
  }

  async createCategory(dto: CreateCategoryDto): Promise<ICatalogCategory> {
    return this.catalogRepository.createCategory({
      slug: dto.slug,
      label: dto.label,
      description: dto.description,
      sortOrder: dto.sortOrder,
    });
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<ICatalogCategory> {
    const existing = await this.catalogRepository.findCategoryById(id);
    if (!existing) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    if (dto.slug && dto.slug !== existing.slug) {
      const activeCount =
        await this.catalogRepository.countActiveProductsByCategorySlug(
          existing.slug,
        );
      if (activeCount > 0) {
        throw new ConflictException(
          'Não é possível alterar o slug de uma categoria com produtos ativos vinculados.',
        );
      }
    }
    return this.catalogRepository.updateCategory(id, dto);
  }

  async setCategoryStatus(
    id: string,
    isActive: boolean,
  ): Promise<ICatalogCategory> {
    const existing = await this.catalogRepository.findCategoryById(id);
    if (!existing) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    if (isActive) {
      return this.catalogRepository.reactivateCategory(id);
    }
    const activeCount =
      await this.catalogRepository.countActiveProductsByCategorySlug(
        existing.slug,
      );
    if (activeCount > 0) {
      throw new ConflictException(
        `Não é possível inativar esta categoria enquanto houver ${activeCount} produto(s) ativo(s) vinculado(s).`,
      );
    }
    return this.catalogRepository.softDeleteCategory(id);
  }

  async createCollection(
    dto: CreateCollectionDto,
  ): Promise<ICatalogCollection> {
    return this.catalogRepository.createCollection({
      slug: dto.slug,
      label: dto.label,
      description: dto.description,
      isFeatured: dto.isFeatured,
    });
  }

  async updateCollection(
    id: string,
    dto: UpdateCollectionDto,
  ): Promise<ICatalogCollection> {
    const existing = await this.catalogRepository.findCollectionById(id);
    if (!existing) {
      throw new NotFoundException('Coleção não encontrada.');
    }
    if (dto.slug && dto.slug !== existing.slug) {
      const activeCount =
        await this.catalogRepository.countActiveProductsByCollectionSlug(
          existing.slug,
        );
      if (activeCount > 0) {
        throw new ConflictException(
          'Não é possível alterar o slug de uma coleção com produtos ativos vinculados.',
        );
      }
    }
    return this.catalogRepository.updateCollection(id, dto);
  }

  async setCollectionStatus(
    id: string,
    isActive: boolean,
  ): Promise<ICatalogCollection> {
    const existing = await this.catalogRepository.findCollectionById(id);
    if (!existing) {
      throw new NotFoundException('Coleção não encontrada.');
    }
    if (isActive) {
      return this.catalogRepository.reactivateCollection(id);
    }
    const activeCount =
      await this.catalogRepository.countActiveProductsByCollectionSlug(
        existing.slug,
      );
    if (activeCount > 0) {
      throw new ConflictException(
        `Não é possível inativar esta coleção enquanto houver ${activeCount} produto(s) ativo(s) vinculado(s).`,
      );
    }
    return this.catalogRepository.softDeleteCollection(id);
  }

  async uploadProductImage(dto: UploadMediaDto): Promise<IUploadObjectResult> {
    const buffer = Buffer.from(dto.dataBase64, 'base64');
    if (buffer.length === 0) {
      throw new BadRequestException('Arquivo de imagem inválido.');
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new BadRequestException(
        'A imagem excede o limite máximo permitido de 5 MB.',
      );
    }

    const ext = MIME_TO_EXT[dto.contentType];
    const safeName = dto.fileName
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    const suffix = randomBytes(6).toString('hex');
    const key = `products/${Date.now()}-${safeName || 'peca'}-${suffix}.${ext}`;

    return this.storageProvider.upload({
      key,
      body: buffer,
      contentType: dto.contentType,
    });
  }
}
