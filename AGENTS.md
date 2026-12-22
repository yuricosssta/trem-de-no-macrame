# AGENTS.md — trem de nó (Monorepo)

Diretrizes operacionais para agentes de codificação atuando no repositório **trem de nó** (`feito à mão` — vitrine virtual e gestão de catálogo, estoque e financeiro).

## Topologia do Monorepo

- **Sem `package.json` na raiz.** Cada subprojeto é um pacote `pnpm` independente com `pnpm-lock.yaml` commitado.
- **`Backend/`** — API NestJS v11 + Mongoose v9 + Zod v4 + EventEmitter2 + Cloudflare R2 + Resend (porta `3001`, deploy serverless Vercel via `vercel.json`). Leia [`Backend/AGENTS.md`](./Backend/AGENTS.md).
- **`Frontend/`** — Next.js 16.5.3 (App Router, Turbopack) + React 19 + Tailwind CSS v4 + Shadcn UI + TanStack React Query v5 + Redux Toolkit + BFF (porta `3000`). Leia [`Frontend/AGENTS.md`](./Frontend/AGENTS.md).
- **`Docs/`** — Fonte visual da marca: `identidade_visual_e_design_system_trem_de_n.md` e `TREM DE NO-BASE VISUAL.jpeg`.
- **[`documento-arquitetura-vivo.md`](./documento-arquitetura-vivo.md)** — Fonte viva de arquitetura, fluxo orientado a eventos e modelagem de domínio.

## Comandos Rápidos

| Ação | Comando |
| :--- | :--- |
| Instalar (use sempre `pnpm`) | `pnpm --dir Backend install` · `pnpm --dir Frontend install` |
| Verificação completa + guardrails | `bash .agents/skills/verify-monorepo/scripts/verify.sh all` |
| Apenas guardrails estáticos | `bash .agents/skills/verify-monorepo/scripts/verify.sh guards` |
| Backend dev / test | `pnpm --dir Backend run start:dev` · `pnpm --dir Backend run test` |
| Frontend dev / build | `pnpm --dir Frontend run dev` · `pnpm --dir Frontend run build` |
| Docker dev (base) | `docker compose up --build -d` (usa `docker-compose.override.yml` gitignored) |
| Docker dev com MongoDB local | `docker compose --profile local-db up --build -d` |

> `docker-compose.prod.yml` não faz parte do repositório — não confie nem crie referências a ele.

## Protocolo para Agentes

1. **Antes de editar:** leia o `AGENTS.md` do subprojeto alvo (`Backend/AGENTS.md` ou `Frontend/AGENTS.md`) e consulte `documento-arquitetura-vivo.md` se a mudança tocar arquitetura, eventos ou contratos de API.
2. **Regras de ambiente:** `Backend/.env`, `Frontend/.env` e `docker-compose.override.yml` são locais e gitignored; use `*.env.example` e `docker-compose.override.example.yml` para novas variáveis.
3. **Lint modifica arquivos:** `pnpm run lint` roda `eslint` com `--fix` em ambos os pacotes — revise o `git diff` após rodar.
4. **Validação obrigatória:** execute `bash .agents/skills/verify-monorepo/scripts/verify.sh <backend|frontend|all>` antes de concluir.
5. **Auditoria de UX obrigatória (`belezura`):** ao modificar qualquer arquivo frontend (`.html`, `.css`, `.js`, `.tsx`, `.liquid`), acione o subagente/skill `belezura` em modo **somente leitura**, apresente o relatório ao usuário e aguarde decisão antes de aplicar correções.
6. **Documentação viva:** atualize `documento-arquitetura-vivo.md` sempre que adicionar/alterar módulos, eventos de domínio, rotas BFF ou variáveis de ambiente.

## Skills Disponíveis (`.agents/skills/`)

- **`verify-monorepo`** — executa guardrails estáticos (sem hex/gray em `.tsx`, BFF, sem hard delete, sem Mongoose em `*.service.ts`, YAML Docker) e validações de Backend/Frontend.
- **`backend-module-scaffold`** — passo a passo para criar módulos NestJS aderentes a todas as regras inegociáveis.
- **`frontend-feature-scaffold`** — passo a passo para criar rotas, BFF, React Query SSR e UI aderentes ao Design System.
