import { queryOptions } from '@tanstack/react-query';
import type {
  AdminCatalogProduct,
  AdminTaxonomyResponse,
  CatalogProduct,
  FeaturedCatalogResponse,
  HealthCheckResponse,
} from '@/features/catalog/types/catalog.types';

async function fetchJsonBff<T>(url: string, fallbackError: string): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    let message = fallbackError;
    try {
      const data = (await response.json()) as { message?: string };
      if (data.message) message = data.message;
    } catch {
      // mantém mensagem padrão
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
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
      return fetchJsonBff<FeaturedCatalogResponse>(
        '/api/catalog/featured',
        'Não foi possível carregar o catálogo em destaque.',
      );
    },
  });
}

export function productDetailQueryOptions(
  slug: string,
  serverFetcher?: () => Promise<CatalogProduct>,
) {
  return queryOptions({
    queryKey: ['catalog', 'product', slug] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchJsonBff<CatalogProduct>(
        `/api/catalog/products/${encodeURIComponent(slug)}`,
        'Não foi possível carregar os detalhes desta peça.',
      );
    },
  });
}

export function adminCatalogProductsQueryOptions(
  serverFetcher?: () => Promise<{ items: AdminCatalogProduct[] }>,
) {
  return queryOptions({
    queryKey: ['admin', 'catalog', 'products'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchJsonBff<{ items: AdminCatalogProduct[] }>(
        '/api/admin/catalog/products',
        'Não foi possível carregar os produtos do painel.',
      );
    },
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function adminCatalogTaxonomyQueryOptions(
  serverFetcher?: () => Promise<AdminTaxonomyResponse>,
) {
  return queryOptions({
    queryKey: ['admin', 'catalog', 'taxonomy'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchJsonBff<AdminTaxonomyResponse>(
        '/api/admin/catalog/taxonomy',
        'Não foi possível carregar categorias e coleções.',
      );
    },
    staleTime: 30 * 1000,
    retry: false,
  });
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
      return fetchJsonBff<HealthCheckResponse>(
        '/api/health',
        'Não foi possível verificar o status da API.',
      );
    },
  });
}
