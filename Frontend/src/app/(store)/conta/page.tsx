import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle, MessageCircle, PackageCheck, UserCog } from 'lucide-react';
import { AccountNav } from '@/components/account/account-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROLE_LABELS } from '@/features/auth/types/auth.types';
import { getServerSession } from '@/lib/bff/backend-client';
import { buildWhatsappUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

interface ContaPageProps {
  searchParams: Promise<{ aviso?: string }>;
}

export default async function ContaPage({ searchParams }: ContaPageProps) {
  const session = await getServerSession();
  if (!session.authenticated || !session.user) {
    redirect('/entrar?next=/conta');
  }

  const params = await searchParams;
  const user = session.user;
  const whatsappUrl = buildWhatsappUrl(
    'olá, trem de nó! gostaria de consultar o andamento do meu pedido.',
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <Badge variant="oliva">{ROLE_LABELS[user.role]}</Badge>
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          olá, {user.name.split(' ')[0]}
        </h1>
        <p className="text-sm text-brand-cafe-muted">{user.email}</p>
      </div>

      <AccountNav role={user.role} />

      {params.aviso === 'acesso_restrito' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            o painel administrativo é exclusivo para a equipe interna da trem de
            nó.
          </p>
        </div>
      )}

      <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
              meus pedidos
            </h2>
            <p className="text-sm leading-relaxed text-brand-cafe-muted">
              acompanhe reservas, confirmações de pagamento Pix e retirada local
              em Conselheiro Lafaiete ou Congonhas.
            </p>
          </div>
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
            <PackageCheck
              className="h-6 w-6"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
        </div>

        <div className="space-y-2 rounded-media border border-border-subtle bg-surface-card p-5">
          <div className="flex items-center gap-2 text-brand-cafe">
            <MessageCircle
              className="h-4 w-4 text-brand-terracota"
              aria-hidden="true"
            />
            <span className="text-sm font-medium lowercase">
              atendimento próximo pelo WhatsApp
            </span>
          </div>
          <p className="text-sm leading-relaxed text-brand-cafe-muted">
            nenhum pedido registrado ainda nesta conta. enquanto finalizamos a
            integração de reservas automáticas, você também pode consultar
            pedidos diretamente com a nossa equipe pelo WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {whatsappUrl && (
            <Button asChild>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                consultar no WhatsApp
              </a>
            </Button>
          )}
          <Button asChild variant={whatsappUrl ? 'outline' : 'default'}>
            <Link href="/conta/dados">
              <UserCog className="h-4 w-4" aria-hidden="true" />
              atualizar meus dados
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/#vitrine">voltar para a vitrine</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
