import { queryOptions } from '@tanstack/react-query';
import type {
  InternalUserListItem,
  SessionResponse,
  UserProfile,
} from '@/features/auth/types/auth.types';

async function fetchJsonClient<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    let message = 'não foi possível carregar os dados.';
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

export function authSessionQueryOptions(
  customFetcher?: () => Promise<SessionResponse>,
) {
  return queryOptions({
    queryKey: ['auth', 'session'] as const,
    queryFn: customFetcher ?? (() => fetchJsonClient<SessionResponse>('/api/auth/session')),
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function userProfileQueryOptions(
  customFetcher?: () => Promise<UserProfile>,
) {
  return queryOptions({
    queryKey: ['users', 'me', 'profile'] as const,
    queryFn:
      customFetcher ?? (() => fetchJsonClient<UserProfile>('/api/users/me/profile')),
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function adminUsersQueryOptions(
  customFetcher?: () => Promise<{ items: InternalUserListItem[] }>,
) {
  return queryOptions({
    queryKey: ['admin', 'users'] as const,
    queryFn:
      customFetcher ??
      (() => fetchJsonClient<{ items: InternalUserListItem[] }>('/api/admin/users')),
    staleTime: 30 * 1000,
    retry: false,
  });
}
