# Frontend — trem de nó

Aplicação **Next.js 16 (App Router)** com **React 19**, **Tailwind CSS v4**, **Shadcn UI**, **TanStack React Query**, **Redux Toolkit** e **Web Storage**.

## Regras Inegociáveis de UI/UX
- **Paleta única solar/terrosa** (sem dark mode), baseada em `Docs/identidade_visual_e_design_system_trem_de_n.md` + Verde-Folha (`#ADAA73`) e fonte manuscrita `Architects Daughter` de `Docs/TREM DE NO-BASE VISUAL.jpeg`.
- **Proibido usar cores hexadecimais estáticas ou utilitários `gray-*`, `slate-*`, `zinc-*`** para fundo, borda, ícone ou texto em componentes `.tsx`. Use sempre tokens semânticos (`bg-brand-areia`, `text-brand-cafe`, `bg-brand-terracota`, `bg-surface-card`, `bg-surface-white`, `border-border-subtle`, `bg-swatch-*`).
- **Auditoria `belezura` obrigatória:** antes de concluir alterações em `.html`, `.css`, `.js`, `.tsx` ou `.liquid`, chame o subagente `belezura` passando os arquivos alterados. Apresente o relatório ao usuário e aguarde decisão antes de aplicar qualquer correção.

## Regras Inegociáveis de Arquitetura & BFF
- **Padrão BFF:** nenhuma chamada HTTP externa a partir de Client Components (`'use client'`). Tudo passa por `src/app/api/*` ou `src/lib/bff/backend-client.ts` (`server-only`).
- **Alias tsconfig:** `@/*` → `./src/*`.
- **Lint com `--fix`:** `pnpm run lint` executa `eslint . --fix` (edita arquivos automaticamente).

## Checklist Obrigatório (React Query + Next.js App Router)
1. No servidor, `getQueryClient()` cria uma instância nova por requisição.
2. No navegador, a mesma chamada devolve o singleton `browserQueryClient`.
3. `staleTime` fica acima de zero nos dois lados (`60 * 1000` ms).
4. Prefetch (Server Component) e hook `useQuery` (Client Component) importam o mesmo `queryOptions`.
5. O Server Component desidrata (`<HydrationBoundary state={dehydrate(queryClient)}>`). O Client Component renderiza o dado.
6. `dehydrate.shouldRedactErrors` retorna `false` no Next.js.
7. Streaming sem `await` inclui consultas `pending` na desidratação (`defaultShouldDehydrateQuery(query) || query.state.status === 'pending'`).
8. Persistência em storage usa somente `defaultShouldDehydrateQuery` (`storageDehydrateOptions`).

## Scripts

```bash
pnpm install        # instala dependências (use sempre pnpm)
pnpm run dev        # servidor de desenvolvimento na porta 3000
pnpm run lint       # eslint . --fix
pnpm run typecheck  # tsc --noEmit
pnpm run build      # build de produção (standalone)
```
