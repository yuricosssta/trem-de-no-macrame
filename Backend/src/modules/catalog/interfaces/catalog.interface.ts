export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

export type ProductVariationType = 'unique' | 'simple_color' | 'composite_matrix';
export type ProductIllustrationKey =
  | 'clutch-mare'
  | 'cachepo-cascata'
  | 'porta-guardanapo-folhagem';
export type SwatchTokenKey =
  | 'cru'
  | 'bege'
  | 'camel'
  | 'terracota'
  | 'salvia'
  | 'pinho';

export interface ICatalogSwatch {
  key: SwatchTokenKey;
  label: string;
}

export interface ICatalogProductImage {
  key: string;
  url: string;
  alt: string;
  isPrimary: boolean;
  colorKey?: SwatchTokenKey;
  provider?: 'r2' | 'noop';
}

export interface ICatalogVariant {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  currentStock: number;
  isAvailable: boolean;
}

export interface IAdminCatalogVariant extends ICatalogVariant {
  unitCost: number;
  unitMargin: number;
}

export interface ICatalogProduct {
  id: string;
  slug: string;
  categorySlug: string;
  categoryLabel: string;
  typeLabel: string;
  name: string;
  subtitle: string;
  collectionSlug: string;
  collectionLabel: string;
  variationType: ProductVariationType;
  badgeLabel: string;
  illustrationKey: ProductIllustrationKey;
  basePrice: number;
  isStartingPrice: boolean;
  composition?: string;
  dimensions: string;
  materials: string[];
  images: ICatalogProductImage[];
  swatches: ICatalogSwatch[];
  variants: ICatalogVariant[];
  artisanNotes: string[];
  isActive: boolean;
  currentStock: number;
}

export interface IAdminCatalogProduct
  extends Omit<ICatalogProduct, 'variants'> {
  variants: IAdminCatalogVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ICatalogCategory {
  id: string;
  slug: string;
  label: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ICatalogCollection {
  id: string;
  slug: string;
  label: string;
  description: string;
  isFeatured: boolean;
  isActive: boolean;
}

export interface IFeaturedCatalogQuery {
  category?: string;
  collection?: string;
}

export interface IFeaturedCatalogResponse {
  items: ICatalogProduct[];
  categories: ICatalogCategory[];
  collections: ICatalogCollection[];
  source: 'mongodb' | 'seed_fallback';
  totalItems: number;
  minPrice: number;
}

export interface IAdminTaxonomyResponse {
  categories: ICatalogCategory[];
  collections: ICatalogCollection[];
}

export interface ICreateProductVariantRecord {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  unitCost: number;
  currentStock: number;
  reservedStock?: number;
  isAvailable: boolean;
}

export interface ICreateProductRecord {
  slug: string;
  categorySlug: string;
  categoryLabel: string;
  typeLabel: string;
  name: string;
  subtitle: string;
  collectionSlug: string;
  collectionLabel: string;
  variationType: ProductVariationType;
  badgeLabel: string;
  illustrationKey: ProductIllustrationKey;
  basePrice: number;
  isStartingPrice: boolean;
  composition?: string;
  dimensions: string;
  materials: string[];
  images: ICatalogProductImage[];
  swatches: ICatalogSwatch[];
  variants: ICreateProductVariantRecord[];
  artisanNotes: string[];
  currentStock: number;
  isActive: boolean;
}

export type IUpdateProductRecord = Partial<ICreateProductRecord>;

export interface ICreateCategoryRecord {
  slug: string;
  label: string;
  description: string;
  sortOrder: number;
}

export interface IUpdateCategoryRecord {
  slug?: string;
  label?: string;
  description?: string;
  sortOrder?: number;
}

export interface ICreateCollectionRecord {
  slug: string;
  label: string;
  description: string;
  isFeatured: boolean;
}

export interface IUpdateCollectionRecord {
  slug?: string;
  label?: string;
  description?: string;
  isFeatured?: boolean;
}

export interface ICatalogRepository {
  findFeatured(query: IFeaturedCatalogQuery): Promise<{
    items: ICatalogProduct[];
    source: 'mongodb' | 'seed_fallback';
  }>;
  findBySlug(slug: string): Promise<ICatalogProduct | null>;
  getCategories(): Promise<ICatalogCategory[]>;
  getCollections(): Promise<ICatalogCollection[]>;
  findAllAdminProducts(): Promise<IAdminCatalogProduct[]>;
  findAdminProductById(id: string): Promise<IAdminCatalogProduct | null>;
  createProduct(input: ICreateProductRecord): Promise<IAdminCatalogProduct>;
  updateProduct(
    id: string,
    input: IUpdateProductRecord,
  ): Promise<IAdminCatalogProduct>;
  softDeleteProduct(id: string): Promise<IAdminCatalogProduct>;
  reactivateProduct(id: string): Promise<IAdminCatalogProduct>;
  listCategories(options?: {
    includeInactive?: boolean;
  }): Promise<ICatalogCategory[]>;
  findCategoryById(id: string): Promise<ICatalogCategory | null>;
  findCategoryBySlug(slug: string): Promise<ICatalogCategory | null>;
  createCategory(input: ICreateCategoryRecord): Promise<ICatalogCategory>;
  updateCategory(
    id: string,
    input: IUpdateCategoryRecord,
  ): Promise<ICatalogCategory>;
  softDeleteCategory(id: string): Promise<ICatalogCategory>;
  reactivateCategory(id: string): Promise<ICatalogCategory>;
  listCollections(options?: {
    includeInactive?: boolean;
  }): Promise<ICatalogCollection[]>;
  findCollectionById(id: string): Promise<ICatalogCollection | null>;
  findCollectionBySlug(slug: string): Promise<ICatalogCollection | null>;
  createCollection(input: ICreateCollectionRecord): Promise<ICatalogCollection>;
  updateCollection(
    id: string,
    input: IUpdateCollectionRecord,
  ): Promise<ICatalogCollection>;
  softDeleteCollection(id: string): Promise<ICatalogCollection>;
  reactivateCollection(id: string): Promise<ICatalogCollection>;
  countActiveProductsByCategorySlug(slug: string): Promise<number>;
  countActiveProductsByCollectionSlug(slug: string): Promise<number>;
}
