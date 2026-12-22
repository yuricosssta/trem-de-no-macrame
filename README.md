# trem de nó — vitrine virtual & gestão

Monorepo da **trem de nó** (`feito à mão`), estruturado como dois pacotes independentes (`Backend/` e `Frontend/`) orquestrados via Docker Compose na rede `app-network`. Não há `package.json` na raiz.

> *"gostinho de praia em Minas, jeitinho mineiro na Bahia"* — atuação inicial em Conselheiro Lafaiete (MG) e Congonhas (MG).

## Estrutura do Monorepo

- [`Backend/`](./Backend/README.md) — API NestJS v11 + Mongoose + Zod + EventEmitter2 + Cloudflare R2 + Resend (deploy serverless na Vercel via `vercel.json`).
- [`Frontend/`](./Frontend/README.md) — Next.js (App Router) + React 19 + Tailwind CSS v4 + Shadcn UI + TanStack React Query + Redux Toolkit + BFF.
- [`documento-arquitetura-vivo.md`](./documento-arquitetura-vivo.md) — documento vivo de arquitetura, regras inegociáveis, modelagem de domínio e fluxos orientados a eventos.
- `Docs/` — identidade visual e design system de referência da marca.

## Pré-requisitos

- Node.js `22+`
- `pnpm` (`corepack enable` ou instalado globalmente)
- Docker & Docker Compose (opcional para desenvolvimento containerizado)

## Subindo com Docker

1. Copie os arquivos de ambiente e o override local (caso ainda não existam):
   ```bash
   cp Backend/.env.example Backend/.env
   cp Frontend/.env.example Frontend/.env
   cp docker-compose.override.example.yml docker-compose.override.yml
   ```
2. Suba **backend** (`:3001`) e **frontend** (`:3000`) conectados ao MongoDB externo configurado em `Backend/.env`:
   ```bash
   docker compose up --build -d
   ```
3. Para desenvolvimento offline com container MongoDB local opcional (`profiles: ["local-db"]`):
   ```bash
   docker compose --profile local-db up --build -d
   ```
   Neste modo, ajuste `MONGODB_URI=mongodb://mongodb:27017/tremdeno` no `Backend/.env`.

## Rodando Localmente (sem Docker)

Em terminais separados:

```bash
# Terminal 1 — Backend (http://localhost:3001)
cd Backend && pnpm install && pnpm run start:dev

# Terminal 2 — Frontend (http://localhost:3000)
cd Frontend && pnpm install && pnpm run dev
```

## Qualidade e Verificação

```bash
# Guardrails + Backend + Frontend
bash .agents/skills/verify-monorepo/scripts/verify.sh all

# Individualmente
cd Backend && pnpm run lint && pnpm run typecheck && pnpm run build && pnpm test
cd Frontend && pnpm run lint && pnpm run typecheck && pnpm run build
```

## Configuração para Agentes de Codificação

- [`AGENTS.md`](./AGENTS.md) e [`CLAUDE.md`](./CLAUDE.md) — instruções raiz do monorepo.
- [`Backend/AGENTS.md`](./Backend/AGENTS.md) — regras inegociáveis do Backend (NestJS v11, Mongoose v9, Zod v4, EventEmitter2).
- [`Frontend/AGENTS.md`](./Frontend/AGENTS.md) — regras inegociáveis do Frontend (Next.js 16, BFF, React Query SSR, Design System `trem de nó`, auditoria `belezura`).
- `.agents/skills/` — skills sob demanda (`verify-monorepo`, `backend-module-scaffold`, `frontend-feature-scaffold`).

> **Nota sobre auditoria de UX:** toda alteração em arquivos frontend (`.html`, `.css`, `.js`, `.tsx`, `.liquid`) deve passar pela auditoria somente-leitura da skill/subagente `belezura` antes de ser concluída, apresentando o relatório ao usuário antes de aplicar qualquer correção.
