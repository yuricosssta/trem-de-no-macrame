import { queryOptions } from '@tanstack/react-query';
import type {
  FeaturedCatalogResponse,
  HealthCheckResponse,
} from '@/features/catalog/types/catalog.types';

async function fetchFeaturedFromBff(): Promise<FeaturedCatalogResponse> {
  const response = await fetch('/api/catalog/featured', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error('Não foi possível carregar o catálogo em destaque.');
  }
  return (await response.json()) as FeaturedCatalogResponse;
}

/**
 * queryOptions compartilhado entre Server Component (prefetchQuery) e Client Component (useQuery).
 * No navegador, sempre consome a rota BFF (/api/catalog/featured).
 */
export function featuredCatalogQueryOptions(
  serverFetcher?: () => Promise<FeaturedCatalogResponse>,
) {
  return queryOptions({
    queryKey: ['catalog', 'featured'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchFeaturedFromBff();
    },
  });
}

async function fetchHealthFromBff(): Promise<HealthCheckResponse> {
  const response = await fetch('/api/health', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error('Não foi possível verificar o status da API.');
  }
  return (await response.json()) as HealthCheckResponse;
}

export function systemHealthQueryOptions(
  serverFetcher?: () => Promise<HealthCheckResponse>,
) {
  return queryOptions({
    queryKey: ['system', 'health'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchHealthFromBff();
    },
  });
}
