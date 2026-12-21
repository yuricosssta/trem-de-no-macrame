import Link from 'next/link';
import { ExternalLink, MessageCircle } from 'lucide-react';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
import { buildWhatsappUrl } from '@/lib/whatsapp';

export function StoreFooter() {
  const whatsappUrl = buildWhatsappUrl(
    'olá, trem de nó! vim pela vitrine e gostaria de tirar uma dúvida.',
  );

  return (
    <footer className="mt-16 bg-brand-terracota text-surface-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
        <div className="space-y-3">
          <TremDeNoLogo variant="vertical" size={168} />
          <p className="max-w-xs text-sm leading-relaxed text-surface-white">
            gostinho de praia em Minas, jeitinho mineiro na Bahia. peças feitas
            à mão, nó por nó.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-lg font-normal lowercase">
            navegação
          </h3>
          <ul className="space-y-1 text-sm lowercase">
            <li>
              <Link
                href="/#vitrine"
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
              >
                vitrine em destaque
              </Link>
            </li>
            <li>
              <Link
                href="/sobre"
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
              >
                nossa história
              </Link>
            </li>
            <li>
              <Link
                href="/conta"
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
              >
                meus pedidos
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-lg font-normal lowercase">
            atendimento &amp; retirada
          </h3>
          <p className="text-sm leading-relaxed text-surface-white">
            Conselheiro Lafaiete (MG) e Congonhas (MG)
            <br />
            pagamento facilitado via Pix
          </p>
          <div className="flex flex-col items-start">
            <a
              href="https://instagram.com/tremdeno"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm text-surface-white underline underline-offset-4 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
            >
              @tremdeno
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm lowercase text-surface-white underline underline-offset-4 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                falar no WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-surface-white/25">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs lowercase text-surface-white sm:flex-row sm:px-6 lg:px-8">
          <span>trem de nó · feito à mão com a <Link
            href="https://grupocazua.com.br/"
            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
          >
            Cazuá
          </Link></span>
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface-white"
          >
            painel interno
          </Link>
        </div>
      </div>
    </footer>
  );
}
