import { queryOptions } from '@tanstack/react-query';
import type {
  AdminOrdersResponse,
  Order,
  OrderStatus,
} from '@/features/orders/types/order.types';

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

export function myOrdersQueryOptions(
  serverFetcher?: () => Promise<{ items: Order[] }>,
) {
  return queryOptions({
    queryKey: ['orders', 'me'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      return fetchJsonBff<{ items: Order[] }>(
        '/api/orders/me',
        'Não foi possível carregar seus pedidos.',
      );
    },
    staleTime: 20 * 1000,
    retry: false,
  });
}

export function adminOrdersQueryOptions(
  statusFilter?: OrderStatus | '',
  serverFetcher?: () => Promise<AdminOrdersResponse>,
) {
  return queryOptions({
    queryKey: ['admin', 'orders', statusFilter || 'all'] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      const query = statusFilter
        ? `?status=${encodeURIComponent(statusFilter)}&limit=100`
        : '?limit=100';
      return fetchJsonBff<AdminOrdersResponse>(
        `/api/admin/orders${query}`,
        'Não foi possível carregar os pedidos.',
      );
    },
    staleTime: 20 * 1000,
    retry: false,
  });
}
