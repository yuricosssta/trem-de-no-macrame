import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/login-form';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
import { Badge } from '@/components/ui/badge';
import { isInternalRole } from '@/features/auth/types/auth.types';
import {
  fetchGoogleAuthAvailability,
  getServerSession,
} from '@/lib/bff/backend-client';
import { sanitizeNextPath } from '@/lib/bff/auth-cookies';

export const dynamic = 'force-dynamic';

interface EntrarPageProps {
  searchParams: Promise<{
    next?: string;
    erro?: string;
    mensagem?: string;
  }>;
}

export default async function EntrarPage({ searchParams }: EntrarPageProps) {
  const params = await searchParams;
  const session = await getServerSession();
  const nextPath = sanitizeNextPath(params.next, '');

  if (session.authenticated && session.user) {
    const fallback = isInternalRole(session.user.role) ? '/admin' : '/conta';
    redirect(nextPath || fallback);
  }

  const availability = await fetchGoogleAuthAvailability();
  const googleEnabled =
    availability.frontendConfigured && availability.backendConfigured;

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-7 sm:p-8">
        <div className="flex flex-col items-center space-y-3 text-center">
          <TremDeNoLogo variant="symbol" className="h-12 w-12" aria-hidden="true" />
          <Badge variant="oliva">acesso seguro</Badge>
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
              entrar na trem de nó
            </h1>
            <p className="text-sm text-brand-cafe-muted">
              acompanhe seus pedidos, atualize seus dados ou acesse o painel
              interno.
            </p>
          </div>
        </div>

        <LoginForm
          nextPath={nextPath}
          googleEnabled={googleEnabled}
          errorCode={params.erro}
          infoCode={params.mensagem}
        />
      </div>
    </div>
  );
}
