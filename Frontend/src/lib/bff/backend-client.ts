import 'server-only';
import { cookies } from 'next/headers';
import { FALLBACK_FEATURED_CATALOG } from '@/lib/bff/fallback-catalog';
import {
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '@/lib/bff/auth-cookies';
import type {
  AuthTokensPayload,
  AuthUser,
  InternalUserListItem,
  SessionResponse,
  UserProfile,
} from '@/features/auth/types/auth.types';
import type {
  AdminCatalogProduct,
  AdminTaxonomyResponse,
  CatalogProduct,
  FeaturedCatalogResponse,
  HealthCheckResponse,
} from '@/features/catalog/types/catalog.types';
import type {
  InventoryOverviewResponse,
  StockMovement,
} from '@/features/inventory/types/inventory.types';
import type {
  AdminOrdersResponse,
  Order,
} from '@/features/orders/types/order.types';
import type { FinanceOverviewResponse } from '@/features/finance/types/finance.types';

const REQUEST_TIMEOUT_MS = 5000;

export class BackendApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'BackendApiError';
  }
}

function getInternalApiUrl(): string {
  return (process.env.INTERNAL_API_URL || 'http://localhost:3001').replace(
    /\/$/,
    '',
  );
}

interface BackendRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT';
  body?: unknown;
  accessToken?: string;
  timeoutMs?: number;
}

export async function backendRequest<T>(
  path: string,
  options: BackendRequestOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? REQUEST_TIMEOUT_MS,
  );

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (options.accessToken) {
      headers.Authorization = `Bearer ${options.accessToken}`;
    }

    const response = await fetch(`${getInternalApiUrl()}${path}`, {
      method: options.method ?? 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      let message = `Erro ao comunicar com o servidor (${response.status}).`;
      let details: Record<string, unknown> | undefined;
      try {
        const errorBody = (await response.json()) as Record<string, unknown>;
        details = errorBody;
        if (Array.isArray(errorBody.message)) {
          message = errorBody.message.join(' ');
        } else if (typeof errorBody.message === 'string') {
          message = errorBody.message;
        }
      } catch {
        // mantém mensagem padrão
      }
      throw new BackendApiError(response.status, message, details);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBackendJson<T>(path: string): Promise<T> {
  return backendRequest<T>(path, { method: 'GET', timeoutMs: 3000 });
}

export async function executeAuthenticatedBackendRequest<T>(
  path: string,
  options: Omit<BackendRequestOptions, 'accessToken'> = {},
): Promise<{
  data: T;
  refreshedTokens?: AuthTokensPayload;
}> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (!accessToken && !refreshToken) {
    throw new BackendApiError(401, 'Sessão não encontrada.');
  }

  if (accessToken) {
    try {
      const data = await backendRequest<T>(path, {
        ...options,
        accessToken,
      });
      return { data };
    } catch (error) {
      if (
        !(error instanceof BackendApiError) ||
        error.status !== 401 ||
        !refreshToken
      ) {
        throw error;
      }
    }
  }

  if (!refreshToken) {
    throw new BackendApiError(401, 'Sessão expirada.');
  }

  const refreshedTokens = await backendRequest<AuthTokensPayload>(
    '/api/v1/auth/refresh',
    {
      method: 'POST',
      body: { refreshToken },
    },
  );

  const data = await backendRequest<T>(path, {
    ...options,
    accessToken: refreshedTokens.accessToken,
  });

  return { data, refreshedTokens };
}

export async function getServerSession(): Promise<SessionResponse> {
  try {
    const result = await executeAuthenticatedBackendRequest<{ user: AuthUser }>(
      '/api/v1/auth/me',
      { method: 'GET' },
    );
    return {
      authenticated: true,
      user: result.data.user,
    };
  } catch {
    return {
      authenticated: false,
      user: null,
    };
  }
}

export async function fetchMyProfileServer(): Promise<UserProfile> {
  const result = await executeAuthenticatedBackendRequest<UserProfile>(
    '/api/v1/users/me/profile',
    { method: 'GET' },
  );
  return result.data;
}

export async function fetchAdminUsersServer(): Promise<{
  items: InternalUserListItem[];
}> {
  const result = await executeAuthenticatedBackendRequest<{
    items: InternalUserListItem[];
  }>('/api/v1/admin/users', { method: 'GET' });
  return result.data;
}

export async function fetchGoogleAuthAvailability(): Promise<{
  frontendConfigured: boolean;
  backendConfigured: boolean;
}> {
  const frontendConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );

  let backendConfigured = false;
  try {
    const config = await backendRequest<{ googleEnabled: boolean }>(
      '/api/v1/auth/config',
      { method: 'GET', timeoutMs: 2500 },
    );
    backendConfigured = config.googleEnabled;
  } catch {
    backendConfigured = false;
  }

  return { frontendConfigured, backendConfigured };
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

export async function fetchProductBySlugServer(
  slug: string,
): Promise<CatalogProduct | null> {
  try {
    return await fetchBackendJson<CatalogProduct>(
      `/api/v1/catalog/products/${encodeURIComponent(slug)}`,
    );
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 404) {
      return null;
    }
    return (
      FALLBACK_FEATURED_CATALOG.items.find(
        (item) => item.isActive && item.slug === slug,
      ) ?? null
    );
  }
}

export async function fetchAdminCatalogProductsServer(): Promise<{
  items: AdminCatalogProduct[];
}> {
  const result = await executeAuthenticatedBackendRequest<{
    items: AdminCatalogProduct[];
  }>('/api/v1/admin/catalog/products', { method: 'GET' });
  return result.data;
}

export async function fetchAdminCatalogTaxonomyServer(): Promise<AdminTaxonomyResponse> {
  const result =
    await executeAuthenticatedBackendRequest<AdminTaxonomyResponse>(
      '/api/v1/admin/catalog/taxonomy',
      { method: 'GET' },
    );
  return result.data;
}

export async function fetchAdminInventoryOverviewServer(
  threshold = 2,
): Promise<InventoryOverviewResponse> {
  const result =
    await executeAuthenticatedBackendRequest<InventoryOverviewResponse>(
      `/api/v1/admin/inventory/overview?threshold=${encodeURIComponent(String(threshold))}`,
      { method: 'GET' },
    );
  return result.data;
}

export async function fetchAdminInventoryMovementsServer(
  limit = 80,
): Promise<{ items: StockMovement[] }> {
  const result = await executeAuthenticatedBackendRequest<{
    items: StockMovement[];
  }>(`/api/v1/admin/inventory/movements?limit=${encodeURIComponent(String(limit))}`, {
    method: 'GET',
  });
  return result.data;
}

export async function fetchMyOrdersServer(): Promise<{ items: Order[] }> {
  const result = await executeAuthenticatedBackendRequest<{ items: Order[] }>(
    '/api/v1/orders/me',
    { method: 'GET' },
  );
  return result.data;
}

export async function fetchAdminOrdersServer(
  limit = 100,
): Promise<AdminOrdersResponse> {
  const result =
    await executeAuthenticatedBackendRequest<AdminOrdersResponse>(
      `/api/v1/admin/orders?limit=${encodeURIComponent(String(limit))}`,
      { method: 'GET' },
    );
  return result.data;
}

export async function fetchAdminFinanceOverviewServer(): Promise<FinanceOverviewResponse> {
  const result =
    await executeAuthenticatedBackendRequest<FinanceOverviewResponse>(
      '/api/v1/admin/finance/overview?limit=150',
      { method: 'GET' },
    );
  return result.data;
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
