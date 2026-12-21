'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { systemHealthQueryOptions } from '@/features/catalog/queries/catalog.queries';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<string, string> = {
  ok: 'operacional',
  offline: 'indisponível',
  connected: 'conectado',
  disconnected: 'desconectado',
  not_configured: 'não configurado',
  r2: 'ativo (R2)',
  resend: 'ativo (Resend)',
  noop: 'simulado (dev)',
  unknown: 'desconhecido',
};

function translateStatus(value?: string): string {
  if (!value) return 'desconhecido';
  return STATUS_LABEL[value] ?? value;
}

export function AdminHealthPanel() {
  const { data, isLoading, isError, isFetching, dataUpdatedAt, refetch } =
    useQuery(systemHealthQueryOptions());

  const lastChecked =
    dataUpdatedAt > 0
      ? new Intl.DateTimeFormat('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(new Date(dataUpdatedAt))
      : null;

  return (
    <div className="space-y-5 rounded-card border border-border-subtle bg-surface-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-normal lowercase text-brand-cafe">
            status dos serviços
          </h2>
          <p className="text-sm text-brand-cafe-muted">
            disponibilidade da loja, banco de dados e integrações.
            {lastChecked ? ` última verificação às ${lastChecked}.` : ''}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            className={cn('h-4 w-4', isFetching && 'animate-spin')}
            aria-hidden="true"
          />
          {isFetching ? 'atualizando...' : 'atualizar'}
        </Button>
      </div>

      {isError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-areia/60 p-4 text-sm text-brand-cafe"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
            aria-hidden="true"
          />
          <span>
            não foi possível consultar o status agora. verifique sua conexão e
            clique em &ldquo;atualizar&rdquo;.
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((slot) => (
            <Skeleton key={slot} className="h-20 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1 rounded-media border border-border-subtle bg-surface-card p-4">
            <span className="text-xs lowercase text-brand-cafe-muted">
              serviço principal
            </span>
            <div>
              <Badge variant={data?.status === 'ok' ? 'oliva' : 'terracota'}>
                {translateStatus(data?.status ?? 'offline')}
              </Badge>
            </div>
          </div>

          <div className="space-y-1 rounded-media border border-border-subtle bg-surface-card p-4">
            <span className="text-xs lowercase text-brand-cafe-muted">
              banco de dados
            </span>
            <p className="text-sm font-bold lowercase text-brand-cafe">
              {translateStatus(data?.database)}
            </p>
          </div>

          <div className="space-y-1 rounded-media border border-border-subtle bg-surface-card p-4">
            <span className="text-xs lowercase text-brand-cafe-muted">
              arquivos e fotos
            </span>
            <p className="text-sm font-bold lowercase text-brand-cafe">
              {translateStatus(data?.providers.storage)}
            </p>
          </div>

          <div className="space-y-1 rounded-media border border-border-subtle bg-surface-card p-4">
            <span className="text-xs lowercase text-brand-cafe-muted">
              envio de e-mails
            </span>
            <p className="text-sm font-bold lowercase text-brand-cafe">
              {translateStatus(data?.providers.mail)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
