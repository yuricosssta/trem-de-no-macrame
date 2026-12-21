export type ProductVariationType =
  | 'unique'
  | 'simple_color'
  | 'composite_matrix';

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

export interface CatalogVariant {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize?: number;
  price: number;
  currentStock: number;
  isAvailable: boolean;
}

export interface CatalogProduct {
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
  illustrationKey:
    | 'clutch-mare'
    | 'cachepo-cascata'
    | 'porta-guardanapo-folhagem';
  basePrice: number;
  isStartingPrice: boolean;
  composition?: string;
  dimensions: string;
  materials: string[];
  swatches: CatalogSwatch[];
  variants: CatalogVariant[];
  artisanNotes: string[];
  isActive: boolean;
  currentStock: number;
}

export interface CatalogCategory {
  slug: 'decoracao' | 'mesa-posta' | 'bolsas';
  label: string;
  description: string;
}

export interface CatalogCollection {
  slug: string;
  label: string;
  description: string;
}

export interface FeaturedCatalogResponse {
  items: CatalogProduct[];
  categories: CatalogCategory[];
  collections: CatalogCollection[];
  source: 'mongodb' | 'seed_fallback';
  totalItems: number;
  minPrice: number;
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
