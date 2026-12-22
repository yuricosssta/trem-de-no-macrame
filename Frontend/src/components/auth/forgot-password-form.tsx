'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(
          data.message ?? 'não foi possível solicitar a redefinição de senha.',
        );
        return;
      }

      setSuccessMessage(
        data.message ??
          'se o e-mail estiver cadastrado como cliente, enviaremos um link para criar ou redefinir sua senha.',
      );
    } catch {
      setError('não foi possível conectar ao servidor. tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-cafe" aria-hidden="true" />
          <p>{successMessage}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="forgot-email"
            className="block text-sm font-medium lowercase text-brand-cafe"
          >
            e-mail da sua conta de cliente
          </label>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            required
            placeholder="seu-email@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          {submitting ? 'enviando link...' : 'enviar link de redefinição'}
        </Button>
      </form>

      <div className="border-t border-border-subtle pt-4">
        <Link
          href="/entrar"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:text-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          voltar para entrar
        </Link>
      </div>
    </div>
  );
}
