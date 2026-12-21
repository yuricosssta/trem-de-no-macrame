import Link from 'next/link';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
import { Button } from '@/components/ui/button';

const FOUNDERS = [
  {
    name: 'Isadora',
    role: 'criação artesanal',
    description:
      'dá forma a cada peça nó por nó, explorando texturas naturais do barbante 24 fios e acabamentos em madeira.',
  },
  {
    name: 'Gustavo',
    role: 'gestão & operação',
    description:
      'cuida da organização do ateliê, controle de estoque e experiência de entrega regional.',
  },
  {
    name: 'Ellen',
    role: 'empreendedorismo & marca',
    description:
      'acompanha o posicionamento da trem de nó, o cuidado com as coleções e o atendimento próximo.',
  },
];

export default function SobrePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
      <section className="flex flex-col items-center gap-6 rounded-card bg-brand-terracota px-6 py-12 text-center text-surface-white sm:px-12">
        <TremDeNoLogo variant="vertical" size={210} animatedIntro />
        <div className="max-w-2xl space-y-3">
          <h1 className="font-display text-3xl font-light lowercase sm:text-4xl">
            gostinho de praia em Minas, jeitinho mineiro na Bahia.
          </h1>
          <p className="text-base leading-relaxed text-surface-white">
            em Minas Gerais, &ldquo;trem&rdquo; representa tudo;
            &ldquo;nó&rdquo; representa o processo manual de cada peça. nascemos
            para incentivar um ritmo mais desacelerado e a conexão com a
            natureza por meio de peças feitas à mão.
          </p>
        </div>
      </section>

      <section aria-labelledby="quem-faz-title" className="space-y-6">
        <h2
          id="quem-faz-title"
          className="font-display text-3xl font-light lowercase text-brand-cafe"
        >
          quem faz acontecer
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {FOUNDERS.map((person) => (
            <article
              key={person.name}
              className="rounded-card border border-border-subtle bg-surface-white p-6 space-y-2"
            >
              <h3 className="font-display text-2xl font-normal text-brand-cafe">
                {person.name}
              </h3>
              <p className="text-xs font-medium uppercase tracking-wide text-brand-terracota">
                {person.role}
              </p>
              <p className="text-sm leading-relaxed text-brand-cafe-muted">
                {person.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface-card p-6 border border-border-subtle">
        <p className="text-sm text-brand-cafe">
          atuação inicial em Conselheiro Lafaiete (MG) e Congonhas (MG), com
          inspiração solar em Morro de São Paulo (BA).
        </p>
        <Button asChild>
          <Link href="/#vitrine">explorar a vitrine</Link>
        </Button>
      </div>
    </div>
  );
}
