import 'server-only';
import { FALLBACK_FEATURED_CATALOG } from '@/lib/bff/fallback-catalog';
import type {
  FeaturedCatalogResponse,
  HealthCheckResponse,
} from '@/features/catalog/types/catalog.types';

const REQUEST_TIMEOUT_MS = 3000;

function getInternalApiUrl(): string {
  return (process.env.INTERNAL_API_URL || 'http://localhost:3001').replace(
    /\/$/,
    '',
  );
}

export async function fetchBackendJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${getInternalApiUrl()}${path}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Backend respondeu status ${response.status}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchFeaturedCatalogServer(
  category?: string,
): Promise<FeaturedCatalogResponse> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  try {
    return await fetchBackendJson<FeaturedCatalogResponse>(
      `/api/v1/catalog/featured${query}`,
    );
  } catch {
    if (!category) {
      return FALLBACK_FEATURED_CATALOG;
    }
    const filtered = FALLBACK_FEATURED_CATALOG.items.filter(
      (item) => item.categorySlug === category,
    );
    return {
      ...FALLBACK_FEATURED_CATALOG,
      items: filtered,
      totalItems: filtered.length,
    };
  }
}

export async function fetchHealthServer(): Promise<HealthCheckResponse> {
  try {
    return await fetchBackendJson<HealthCheckResponse>('/health');
  } catch {
    return {
      status: 'offline',
      service: 'trem-de-no-backend',
      timestamp: new Date().toISOString(),
      database: 'unknown',
      providers: {
        storage: 'unknown',
        mail: 'unknown',
      },
    };
  }
}
