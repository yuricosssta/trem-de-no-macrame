import { Hand, Info } from 'lucide-react';

const DEFAULT_NOTES = [
  'por serem feitos à mão, as peças podem apresentar pequenas variações de tamanho.',
  'vaso, planta e itens de mesa das fotos são sugestão de uso e não acompanham a peça.',
  'retirada local e entrega regional disponíveis em Conselheiro Lafaiete (MG) e Congonhas (MG).',
];

export function ArtisanNote({ notes = DEFAULT_NOTES }: { notes?: string[] }) {
  return (
    <section
      aria-labelledby="nota-artesanal-title"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8"
    >
      <div className="rounded-card border border-border-subtle bg-surface-card p-6 sm:p-8">
        <div className="mb-4 flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-brand-areia text-brand-terracota">
            <Hand className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h2
            id="nota-artesanal-title"
            className="font-display text-2xl font-light lowercase text-brand-cafe"
          >
            nota artesanal
          </h2>
        </div>
        <ul className="space-y-2.5">
          {notes.map((note) => (
            <li
              key={note}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-brand-cafe"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
