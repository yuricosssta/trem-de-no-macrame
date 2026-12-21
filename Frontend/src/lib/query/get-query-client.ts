import {
  defaultShouldDehydrateQuery,
  isServer,
  QueryClient,
} from '@tanstack/react-query';

const DEFAULT_STALE_TIME_MS = 60 * 1000;

/**
 * Opções de desidratação exclusivas para persistência em storage
 * (não inclui queries pending).
 */
export const storageDehydrateOptions = {
  shouldDehydrateQuery: defaultShouldDehydrateQuery,
};

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Acima de zero no servidor e no navegador para evitar refetch imediato pós-hidratação.
        staleTime: DEFAULT_STALE_TIME_MS,
      },
      dehydrate: {
        // Inclui consultas pending para suportar streaming sem await no App Router.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === 'pending',
        // Next.js gerencia a redação de erros em produção.
        shouldRedactErrors: () => false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (isServer) {
    // No servidor, sempre cria uma instância nova por requisição.
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}
