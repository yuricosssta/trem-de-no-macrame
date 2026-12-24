'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isInternalRole, type AuthUser } from '@/features/auth/types/auth.types';

const ERROR_MESSAGES: Record<string, string> = {
  google_nao_configurado:
    'o login com Google ainda não foi configurado neste ambiente. adicione GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET para habilitar.',
  google_cancelado: 'o acesso com Google foi cancelado. tente novamente quando quiser.',
  google_estado_invalido: 'a sessão de login com Google expirou. tente entrar novamente.',
  google_troca_falhou: 'não foi possível concluir a validação junto ao Google. tente novamente.',
  google_token_ausente: 'não recebemos a confirmação de identidade do Google.',
  conta_inativa: 'esta conta está inativa. fale com a administração da trem de nó.',
  banco_indisponivel:
    'o banco de dados está indisponível no momento. configure MONGODB_URI no Backend para usar autenticação.',
  autenticacao_falhou: 'não foi possível entrar com sua conta Google agora. tente novamente.',
};

const INFO_MESSAGES: Record<string, string> = {
  senha_redefinida: 'senha redefinida com sucesso! você já pode entrar com e-mail e senha.',
  sessao_encerrada: 'você saiu da sua conta com segurança.',
};

interface LoginFormProps {
  nextPath: string;
  googleEnabled: boolean;
  errorCode?: string;
  infoCode?: string;
}

export function LoginForm({
  nextPath,
  googleEnabled,
  errorCode,
  infoCode,
}: LoginFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [redirectingGoogle, setRedirectingGoogle] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const queryError = errorCode
    ? (ERROR_MESSAGES[errorCode] ?? 'não foi possível concluir seu acesso.')
    : null;
  const infoMessage = infoCode ? INFO_MESSAGES[infoCode] : null;
  const displayError = formError ?? queryError;

  const googleHref = nextPath
    ? `/api/auth/google?next=${encodeURIComponent(nextPath)}`
    : '/api/auth/google';

  async function handleEmailSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = (await response.json()) as {
        authenticated?: boolean;
        user?: AuthUser;
        message?: string;
      };

      if (!response.ok || !data.authenticated || !data.user) {
        setFormError(
          data.message ??
            'e-mail ou senha inválidos. se sua conta usa Google, entre com o botão acima.',
        );
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });

      const destination =
        nextPath &&
        (!nextPath.startsWith('/admin') || isInternalRole(data.user.role))
          ? nextPath
          : isInternalRole(data.user.role)
            ? '/admin'
            : '/conta';

      router.push(destination);
      router.refresh();
    } catch {
      setFormError('não foi possível conectar ao servidor. tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {infoMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-cafe" aria-hidden="true" />
          <p>{infoMessage}</p>
        </div>
      )}

      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>{displayError}</p>
        </div>
      )}

      {!googleEnabled && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-media border border-border-subtle bg-surface-card p-4 text-xs leading-relaxed text-brand-cafe-muted"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            aviso de ambiente: o login social com Google ainda não possui credenciais
            configuradas neste servidor. defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET
            para ativar o botão abaixo.
          </p>
        </div>
      )}

      <div className="space-y-3">
        <Button asChild size="lg" className="w-full">
          <a
            href={googleHref}
            aria-disabled={redirectingGoogle}
            onClick={(event) => {
              if (redirectingGoogle) {
                event.preventDefault();
                return;
              }
              setRedirectingGoogle(true);
            }}
            className={redirectingGoogle ? 'pointer-events-none opacity-80' : undefined}
          >
            {redirectingGoogle ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M21.8 10.2h-9.6v3.9h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.7 0-.6-.1-1.3-.3-1.9Z" />
                <path d="M12.2 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.7C4.6 19.7 8.1 22 12.2 22Z" />
                <path d="M6.4 13.6c-.2-.6-.3-1.1-.3-1.7s.1-1.2.3-1.7V7.5H2.9C2.3 8.8 2 10.3 2 11.9s.3 3.1.9 4.4l3.5-2.7Z" />
                <path d="M12.2 5.9c1.5 0 2.9.5 4 1.6l3-3C17.4 2.8 15 1.9 12.2 1.9 8.1 1.9 4.6 4.2 2.9 7.5l3.5 2.7c.8-2.5 3.1-4.3 5.8-4.3Z" />
              </svg>
            )}
            {redirectingGoogle
              ? 'redirecionando para o Google...'
              : 'continuar com Google'}
          </a>
        </Button>

        <p className="text-center text-xs leading-relaxed text-brand-cafe-muted">
          clientes novos se cadastram em um clique com o Google.{' '}
          <strong className="font-medium text-brand-cafe">
            equipe interna e administração
          </strong>{' '}
          entram exclusivamente pelo Google.
        </p>
      </div>

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-border-subtle" />
        <span className="px-3 text-xs lowercase text-brand-cafe-muted">
          ou cliente com senha cadastrada
        </span>
        <div className="flex-1 border-t border-border-subtle" />
      </div>

      <form onSubmit={handleEmailSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-sm font-medium lowercase text-brand-cafe"
          >
            e-mail
          </label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            placeholder="seu-email@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              senha
            </label>
            <Link
              href="/esqueci-senha"
              className="inline-flex min-h-11 items-center rounded-media px-1 text-xs font-medium lowercase text-brand-terracota underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              esqueci minha senha
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="digite sua senha"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <Button
          type="submit"
          variant="outline"
          className="w-full"
          disabled={submitting}
        >
          {submitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          {submitting ? 'entrando...' : 'entrar com e-mail e senha'}
        </Button>
      </form>
    </div>
  );
}
