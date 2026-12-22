export type ProductVariationType =
  | 'unique'
  | 'simple_color'
  | 'composite_matrix';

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

export interface CatalogSwatch {
  key: SwatchTokenKey;
  label: string;
}

export interface CatalogProductImage {
  key: string;
  url: string;
  alt: string;
  isPrimary: boolean;
  colorKey?: SwatchTokenKey;
  provider?: 'r2' | 'noop';
}

export interface CatalogVariant {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  currentStock: number;
  isAvailable: boolean;
}

export interface AdminCatalogVariant extends CatalogVariant {
  unitCost: number;
  unitMargin: number;
}

export interface CatalogProduct {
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
  images: CatalogProductImage[];
  swatches: CatalogSwatch[];
  variants: CatalogVariant[];
  artisanNotes: string[];
  isActive: boolean;
  currentStock: number;
}

export interface AdminCatalogProduct extends Omit<CatalogProduct, 'variants'> {
  variants: AdminCatalogVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CatalogCategory {
  id: string;
  slug: string;
  label: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CatalogCollection {
  id: string;
  slug: string;
  label: string;
  description: string;
  isFeatured: boolean;
  isActive: boolean;
}

export interface FeaturedCatalogResponse {
  items: CatalogProduct[];
  categories: CatalogCategory[];
  collections: CatalogCollection[];
  source: 'mongodb' | 'seed_fallback';
  totalItems: number;
  minPrice: number;
}

export interface AdminTaxonomyResponse {
  categories: CatalogCategory[];
  collections: CatalogCollection[];
}

export interface HealthCheckResponse {
  status: 'ok' | 'offline';
  service: string;
  timestamp: string;
  database: 'connected' | 'disconnected' | 'not_configured' | 'unknown';
  providers: {
    storage: 'r2' | 'noop' | 'unknown';
    mail: 'resend' | 'noop' | 'unknown';
  };
}
