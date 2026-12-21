import Link from 'next/link';
import { MessageCircle, PackageCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buildWhatsappUrl } from '@/lib/whatsapp';

export default function ContaPage() {
  const whatsappUrl = buildWhatsappUrl(
    'olá, trem de nó! gostaria de consultar o andamento do meu pedido.',
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <Badge variant="oliva">área do cliente</Badge>
            <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
              meus pedidos
            </h1>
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
            em breve você poderá entrar com sua conta e acompanhar todo o
            histórico de reservas por aqui. enquanto isso, consulte seu pedido
            diretamente com a nossa equipe pelo WhatsApp.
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
            <Link href="/#vitrine">voltar para a vitrine</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/sobre">sobre a trem de nó</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
