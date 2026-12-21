export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

export type ProductVariationType = 'unique' | 'simple_color' | 'composite_matrix';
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

export interface ICatalogVariant {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  currentStock: number;
  isAvailable: boolean;
}

export interface ICatalogProduct {
  id: string;
  slug: string;
  categorySlug: 'decoracao' | 'mesa-posta' | 'bolsas';
  categoryLabel: string;
  typeLabel: string;
  name: string;
  subtitle: string;
  collectionSlug: string;
  collectionLabel: string;
  variationType: ProductVariationType;
  badgeLabel: string;
  illustrationKey: 'clutch-mare' | 'cachepo-cascata' | 'porta-guardanapo-folhagem';
  basePrice: number;
  isStartingPrice: boolean;
  composition?: string;
  dimensions: string;
  materials: string[];
  swatches: ICatalogSwatch[];
  variants: ICatalogVariant[];
  artisanNotes: string[];
  isActive: boolean;
  currentStock: number;
}

export interface ICatalogCategory {
  slug: 'decoracao' | 'mesa-posta' | 'bolsas';
  label: string;
  description: string;
}

export interface ICatalogCollection {
  slug: string;
  label: string;
  description: string;
}

export interface IFeaturedCatalogQuery {
  category?: 'decoracao' | 'mesa-posta' | 'bolsas';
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

export interface ICatalogRepository {
  findFeatured(query: IFeaturedCatalogQuery): Promise<{
    items: ICatalogProduct[];
    source: 'mongodb' | 'seed_fallback';
  }>;
  getCategories(): Promise<ICatalogCategory[]>;
  getCollections(): Promise<ICatalogCollection[]>;
}
