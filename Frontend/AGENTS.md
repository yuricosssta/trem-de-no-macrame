<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Frontend/AGENTS.md — Regras de Engenharia & Design System

Escopo: **Next.js 16.5.3 (App Router, Turbopack)**, **React 19**, **Tailwind CSS v4**, **Shadcn UI**, **TanStack React Query v5**, **Redux Toolkit**, **Web Storage**, **Zod v4**, `@vercel/speed-insights`. Alias `tsconfig`: `@/*` → `./src/*`.

## Regras Inegociáveis de UI/UX (`trem de nó`)

1. **Tema único solar/terroso (sem dark mode):** tokens oficiais definidos em [`src/app/globals.css`](./src/app/globals.css), baseados em `../Docs/identidade_visual_e_design_system_trem_de_n.md` + token complementar Verde-Folha (`#ADAA73`) e fonte `Architects Daughter` de `../Docs/TREM DE NO-BASE VISUAL.jpeg`.
2. **Zero hex e zero cinzas genéricos em `.tsx`:** é proibido usar cores hexadecimais estáticas (`#...`) ou utilitários `gray-*`, `slate-*`, `zinc-*` em qualquer `.tsx`. Use apenas tokens semânticos (`bg-brand-areia`, `bg-brand-terracota`, `text-brand-cafe`, `text-surface-white`, `bg-surface-card`, `border-border-subtle`, `bg-swatch-*`).
3. **Logotipo canônico único:** importe sempre de `@/components/brand/TremDeNoLogo` (`variant`: `badge` | `vertical` | `horizontal` | `symbol`). Em fundos terracota, use `tone="on-terracota"`. Quando dentro de `<Link>` já rotulado, passe `aria-hidden="true"`.
4. **Contraste WCAG AA:** sobre Terracota (`#A85434`), use `text-surface-white` / `fill-surface-white` (`5.27:1`). Sobre Oliva (`#A9A46B`), prefira `bg-brand-oliva/35 text-brand-cafe`. Alvos de toque mínimos `min-h-11` (`44px+`). Respeite `prefers-reduced-motion: reduce`.
5. **Auditoria `belezura` obrigatória:** após criar ou editar qualquer arquivo `.html`, `.css`, `.js`, `.tsx` ou `.liquid`, chame o subagente/skill `belezura` em modo **somente leitura** passando os arquivos alterados. Apresente o relatório ao usuário e aguarde decisão antes de aplicar correções.

## Padrão BFF (Backend-for-Frontend)

- **Zero chamadas HTTP externas em Client Components (`'use client'`).**
- Client Components chamam apenas rotas internas `src/app/api/*`.
- Server Components e Route Handlers usam [`src/lib/bff/backend-client.ts`](./src/lib/bff/backend-client.ts) (`import 'server-only'`), lendo `process.env.INTERNAL_API_URL`.

## Data Fetching & Checklist Obrigatório (React Query + Next.js App Router)

Referência implementada em [`src/lib/query/get-query-client.ts`](./src/lib/query/get-query-client.ts):

1. No servidor, `getQueryClient()` cria uma instância nova por requisição.
2. No navegador, a mesma chamada devolve o singleton `browserQueryClient`.
3. `staleTime` fica acima de zero nos dois lados (`60 * 1000` ms).
4. Prefetch (Server Component) e hook `useQuery` (Client Component) importam o mesmo `queryOptions`.
5. O Server Component desidrata (`<HydrationBoundary state={dehydrate(queryClient)}>`). O Client Component renderiza o dado.
6. `dehydrate.shouldRedactErrors` retorna `false` no Next.js.
7. Streaming sem `await` inclui consultas `pending` na desidratação (`defaultShouldDehydrateQuery(query) || query.state.status === 'pending'`).
8. Persistência em storage usa somente `defaultShouldDehydrateQuery` (`storageDehydrateOptions`).

Core business e SEO nunca devem depender apenas do client; pré-carregue no servidor.

## Regras Estritas React 19 / Next.js 16 ESLint

- Inicialize singletons client (ex.: store Redux) com `useState(() => makeStore())` — nunca leia/escreva `ref.current` durante o render.
- Evite `setState` síncrono dentro de `useEffect` — derive estado de `searchParams`/props ou compare chaves de snapshot (`currentBagKey`).
- `pnpm run lint` roda `eslint . --fix` (edita arquivos automaticamente).
- Route Groups: `(store)` (vitrine, `/sobre`, `/conta`) e `(admin)` (`/admin`).

## Checklist Antes de Concluir

- `bash ../.agents/skills/verify-monorepo/scripts/verify.sh frontend` (executa guards + `lint --fix`, `typecheck`, `next build`).
- Se alterou UI (`.tsx`/`.css`), execute a auditoria somente-leitura `belezura`.
- Para novas páginas/features, siga `.agents/skills/frontend-feature-scaffold/SKILL.md`.
