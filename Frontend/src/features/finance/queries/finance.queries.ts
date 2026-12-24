import { queryOptions } from '@tanstack/react-query';
import type {
  FinanceEntryType,
  FinanceOverviewResponse,
} from '@/features/finance/types/finance.types';

export interface FinanceQueryFilters {
  from?: string;
  to?: string;
  type?: FinanceEntryType | '';
}

export function adminFinanceOverviewQueryOptions(
  filters: FinanceQueryFilters = {},
  serverFetcher?: () => Promise<FinanceOverviewResponse>,
) {
  return queryOptions({
    queryKey: [
      'admin',
      'finance',
      'overview',
      filters.from || 'all',
      filters.to || 'all',
      filters.type || 'all',
    ] as const,
    queryFn: async () => {
      if (typeof window === 'undefined' && serverFetcher) {
        return serverFetcher();
      }
      const params = new URLSearchParams();
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      if (filters.type) params.set('type', filters.type);
      params.set('limit', '150');

      const response = await fetch(
        `/api/admin/finance/overview?${params.toString()}`,
        {
          method: 'GET',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        },
      );
      if (!response.ok) {
        let message = 'Não foi possível carregar o resumo financeiro.';
        try {
          const body = (await response.json()) as { message?: string };
          if (body.message) message = body.message;
        } catch {
          // mantém mensagem padrão
        }
        throw new Error(message);
      }
      return (await response.json()) as FinanceOverviewResponse;
    },
    staleTime: 20 * 1000,
    retry: false,
  });
}
