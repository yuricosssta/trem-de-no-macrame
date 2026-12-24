'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { adminUsersQueryOptions } from '@/features/auth/queries/auth.queries';
import {
  INTERNAL_ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type InternalUserListItem,
  type InternalUserRole,
} from '@/features/auth/types/auth.types';

interface AdminUsersManagerProps {
  currentUserId: string;
}

export function AdminUsersManager({ currentUserId }: AdminUsersManagerProps) {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery(adminUsersQueryOptions());

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InternalUserRole>('SALES');
  const [creating, setCreating] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function refreshList() {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  }

  async function handleCreateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setCreating(true);

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
        }),
      });

      const body = (await response.json()) as {
        user?: InternalUserListItem;
        promotedFromCustomer?: boolean;
        inviteSent?: boolean;
        message?: string;
      };

      if (!response.ok || !body.user) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível cadastrar o usuário interno.',
        });
        return;
      }

      setName('');
      setEmail('');
      await refreshList();

      const extra = body.promotedFromCustomer
        ? ' conta de cliente existente foi promovida e a senha local foi desabilitada.'
        : ' a pessoa já pode entrar com Google usando esse e-mail.';
      setFeedback({
        type: 'success',
        text: `usuário ${body.user.email} autorizado como ${ROLE_LABELS[body.user.role]}.${extra}`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'não foi possível conectar ao servidor. tente novamente.',
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleChangeRole(
    userId: string,
    newRole: InternalUserRole,
  ) {
    setFeedback(null);
    setBusyUserId(userId);
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });

      const body = (await response.json()) as {
        user?: InternalUserListItem;
        message?: string;
      };
      if (!response.ok || !body.user) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível atualizar a função.',
        });
        return;
      }

      await refreshList();
      setFeedback({
        type: 'success',
        text: `função de ${body.user.name} alterada para ${ROLE_LABELS[body.user.role]}. sessões anteriores foram revogadas.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'não foi possível atualizar a função agora.',
      });
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleStatus(target: InternalUserListItem) {
    setFeedback(null);
    setBusyUserId(target.id);
    const nextActive = !target.isActive;

    try {
      const response = await fetch(`/api/admin/users/${target.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });

      const body = (await response.json()) as {
        user?: InternalUserListItem;
        message?: string;
      };
      if (!response.ok || !body.user) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível alterar o status da conta.',
        });
        return;
      }

      await refreshList();
      setConfirmDeactivateId(null);
      setFeedback({
        type: 'success',
        text: nextActive
          ? `conta de ${body.user.name} reativada.`
          : `conta de ${body.user.name} inativada e sessões revogadas imediatamente.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'não foi possível alterar o status agora.',
      });
    } finally {
      setBusyUserId(null);
    }
  }

  const users = data?.items ?? [];

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={
            feedback.type === 'error'
              ? 'flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe'
              : 'flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe'
          }
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-cafe" aria-hidden="true" />
          )}
          <p>{feedback.text}</p>
        </div>
      )}

      <form
        onSubmit={handleCreateUser}
        className="space-y-5 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
              cadastrar novo usuário interno
            </h2>
            <p className="text-sm text-brand-cafe-muted">
              contas internas entram apenas via Google com o e-mail autorizado.
              se o e-mail já for de cliente, ele será promovido automaticamente.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="new-internal-name"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              nome completo
            </label>
            <Input
              id="new-internal-name"
              required
              placeholder="Ana Oliveira"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-internal-email"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              e-mail Google
            </label>
            <Input
              id="new-internal-email"
              type="email"
              required
              placeholder="equipe@tremdeno.com.br"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-internal-role"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              função (RBAC)
            </label>
            <select
              id="new-internal-role"
              value={role}
              onChange={(event) =>
                setRole(event.target.value as InternalUserRole)
              }
              className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-4 py-2.5 text-sm lowercase text-brand-cafe focus-visible:border-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {INTERNAL_ROLES.map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {ROLE_LABELS[roleKey]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs text-brand-cafe-muted">
          permissões da função selecionada:{' '}
          <strong className="font-medium text-brand-cafe">
            {ROLE_DESCRIPTIONS[role]}
          </strong>
        </p>

        <div className="flex justify-end">
          <Button type="submit" disabled={creating}>
            {creating && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {creating ? 'cadastrando...' : 'autorizar e enviar convite'}
          </Button>
        </div>
      </form>

      <section className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
            equipe autorizada
          </h2>
          <Badge variant="areia">
            {users.length} {users.length === 1 ? 'conta' : 'contas'}
          </Badge>
        </div>

        {isLoading && (
          <div
            aria-label="carregando lista de usuários internos"
            className="divide-y divide-border-subtle"
          >
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-2">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-64" />
                  <Skeleton className="h-3 w-56" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-11 w-40" />
                  <Skeleton className="h-11 w-24 rounded-pill" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
            <p>
              {error instanceof Error
                ? error.message
                : 'erro ao carregar usuários internos.'}
            </p>
          </div>
        )}

        {!isLoading && !error && users.length === 0 && (
          <p className="rounded-media border border-border-subtle bg-surface-card p-5 text-sm text-brand-cafe-muted">
            nenhum usuário interno registrado ainda.
          </p>
        )}

        <div className="divide-y divide-border-subtle">
          {users.map((item) => {
            const isSelf = item.id === currentUserId;
            const protectedAccount = item.isEnvAdmin || isSelf;
            const isBusy = busyUserId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-brand-cafe">{item.name}</p>
                    <Badge variant={item.isActive ? 'oliva' : 'outline'}>
                      {item.isActive ? 'ativo' : 'inativo'}
                    </Badge>
                    {item.isEnvAdmin && (
                      <Badge variant="terracota">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        admin .env
                      </Badge>
                    )}
                    {isSelf && <Badge variant="areia">você</Badge>}
                  </div>
                  <p className="truncate text-sm text-brand-cafe-muted">
                    {item.email}
                  </p>
                  <p className="text-xs text-brand-cafe-muted">
                    {ROLE_DESCRIPTIONS[item.role]}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  <select
                    aria-label={`função de ${item.name}`}
                    value={item.role}
                    disabled={protectedAccount || isBusy}
                    onChange={(event) =>
                      handleChangeRole(
                        item.id,
                        event.target.value as InternalUserRole,
                      )
                    }
                    className="min-h-11 rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:border-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-surface-card disabled:opacity-70"
                  >
                    {INTERNAL_ROLES.map((roleKey) => (
                      <option key={roleKey} value={roleKey}>
                        {ROLE_LABELS[roleKey]}
                      </option>
                    ))}
                  </select>

                  {item.isActive && confirmDeactivateId === item.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(item)}
                      >
                        {isBusy && (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        )}
                        confirmar inativação
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setConfirmDeactivateId(null)}
                      >
                        cancelar
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant={item.isActive ? 'outline' : 'secondary'}
                      size="sm"
                      disabled={protectedAccount || isBusy}
                      onClick={() => {
                        if (item.isActive) {
                          setConfirmDeactivateId(item.id);
                          return;
                        }
                        handleToggleStatus(item);
                      }}
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : item.isActive ? (
                        <UserX className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                      )}
                      {item.isActive ? 'inativar' : 'reativar'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
