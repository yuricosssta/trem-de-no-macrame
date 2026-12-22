import { queryOptions } from '@tanstack/react-query';
import type {
  InventoryOverviewResponse,
  StockMovement,
  StockMovementType,
} from '@/features/inventory/types/inventory.types';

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

export function adminInventoryOverviewQueryOptions(
  threshold = 2,
  serverFetcher?: () => Promise<InventoryOverviewResponse>,
) {
  return queryOptions({
    queryKey: ['admin', 'inventory', 'overview', threshold] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchJsonBff<InventoryOverviewResponse>(
        `/api/admin/inventory/overview?threshold=${encodeURIComponent(String(threshold))}`,
        'Não foi possível carregar o resumo de estoque.',
      );
    },
    staleTime: 20 * 1000,
    retry: false,
  });
}

export function adminInventoryMovementsQueryOptions(
  typeFilter?: StockMovementType | '',
  serverFetcher?: () => Promise<{ items: StockMovement[] }>,
) {
  return queryOptions({
    queryKey: ['admin', 'inventory', 'movements', typeFilter || 'all'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      const query = typeFilter
        ? `?type=${encodeURIComponent(typeFilter)}&limit=80`
        : '?limit=80';
      return fetchJsonBff<{ items: StockMovement[] }>(
        `/api/admin/inventory/movements${query}`,
        'Não foi possível carregar o histórico de movimentações.',
      );
    },
    staleTime: 20 * 1000,
    retry: false,
  });
}
