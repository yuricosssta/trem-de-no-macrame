# Documento de Arquitetura Vivo — trem de nó

> **Status:** Fundação inicial estabelecida  
> **Última atualização:** 2026-12-21  
> **Marca:** `trem de nó` · `feito à mão`  
> **Origem:** Conselheiro Lafaiete (MG) & Congonhas (MG) — referência estética em Morro de São Paulo (BA)

---

## 1. Visão Geral do Produto

A plataforma atende simultaneamente:
1. **Vitrine virtual pública (`(store)`)** — navegação por uso/ambiente (`decoração`, `mesa posta`, `bolsas`, `coleções`), página institucional (`/sobre`), seleção de variações (peça única, cor simples e matriz cor × tamanho de kit com preço escalonado), sacola persistida localmente e área de cliente (`/conta` — *meus pedidos*).
2. **Painel interno de gestão (`(admin)`)** — exposição de produtos por categorias e coleções, controle de estoque, registro de vendas manuais, confirmação de pagamentos Pix e gestão financeira (receitas, custos e margens).

---

## 2. Topologia do Monorepo e Docker

Não existe `package.json` na raiz. Cada subprojeto é um pacote `pnpm` independente com `pnpm-lock.yaml` commitado.

```text
trem-de-no-macrame/
├── Backend/                        # NestJS v11 + Mongoose + Zod + EventEmitter2 (porta 3001)
├── Frontend/                       # Next.js 16 App Router + Tailwind v4 + React Query + Redux (porta 3000)
├── Docs/                           # Identidade visual e design system de referência
├── docker-compose.yml              # Orquestração base: backend + frontend na app-network
├── docker-compose.override.example.yml # Template de override de dev + MongoDB opcional (local-db)
├── docker-compose.override.yml     # Gitignored — volumes de hot-reload e MongoDB local opcional
└── documento-arquitetura-vivo.md   # Este documento
```

### Orquestração Docker
- Rede `app-network` (`driver: bridge`) conectando `tremdeno-backend` (`3001:3001`) e `tremdeno-frontend` (`3000:3000`).
- O Frontend se comunica com o Backend exclusivamente via BFF usando `INTERNAL_API_URL=http://backend:3001` dentro do Docker (ou `http://localhost:3001` fora do Docker).
- MongoDB local é opcional via profile `local-db` definido em `docker-compose.override.yml` (`docker compose --profile local-db up --build -d`). Por padrão, `MONGODB_URI` pode apontar para um MongoDB Atlas ou instância externa.

---

## 3. Arquitetura do Backend (`Backend/`)

### Stack & Infraestrutura
- **Framework:** NestJS v11 (`@nestjs/platform-express`)
- **Persistência:** MongoDB via Mongoose v9 (`@nestjs/mongoose` v11 + driver `mongodb` ~7.9)
- **Validação:** Zod v4 + `ZodValidationPipe` global/por endpoint
- **Eventos de Domínio:** `@nestjs/event-emitter` (`EventEmitter2`)
- **Storage de Mídia:** Cloudflare R2 (`R2StorageProvider` via `@aws-sdk/client-s3`) com fallback automático `NoopStorageProvider` em desenvolvimento sem credenciais.
- **E-mail Transacional:** Resend (`ResendMailProvider` via `resend`) com fallback automático `NoopMailProvider` em desenvolvimento sem credenciais.
- **Deploy Serverless:** Vercel (`vercel.json` + `src/serverless.ts`) compartilhando o mesmo factory NestJS (`src/app.factory.ts`) do servidor local (`src/main.ts`).

### Regras Inegociáveis do Backend
1. **Isolamento de Banco:** `Services` **nunca** importam ou instanciam `Model` do Mongoose; apenas `Repositories` acessam o banco. Esta regra é reforçada automaticamente no ESLint (`no-restricted-imports` para `src/**/*.service.ts`).
2. **ObjectIds Seguros:** Todo ID do MongoDB é validado e instanciado via `toObjectId(id)` (`new Types.ObjectId(id)`).
3. **Mitigação de Ponto Flutuante:** Todo cálculo monetário ou de estoque **deve** usar `Precision` (`Precision.round`, `add`, `subtract`, `multiply`, `divide`, `toCents`, `fromCents`).
4. **Soft Delete Obrigatório:** Proibido *hard delete*. Toda exclusão usa `isActive: false`, bloqueada se `currentStock !== 0` (`ConflictException`).
5. **Validação Zod:** Todo payload de entrada passa por schema Zod + `ZodValidationPipe` antes dos controllers.
6. **Convenção de Interfaces:** ESLint exige prefixo `I` em PascalCase (`^I[A-Z]`) para toda `interface`.
7. **Lint com `--fix`:** `pnpm run lint` executa `eslint` com `--fix`.

### Alias de Importação
- `src/*` → `./src/*` (configurado em `tsconfig.json` e `jest.config.ts`).

### Arquitetura de Camadas

```text
HTTP Request → ZodValidationPipe → Controller → Service → Repository (BaseRepository) → MongoDB
                                                   │
                                                   └── EventEmitter2 (domain events)
                                                           ├── InventoryEventsListener (baixa de estoque)
                                                           └── FinanceEventsListener (lançamento financeiro)
```

### Fluxo Híbrido de Vendas & Eventos (`EventEmitter2`)

1. **Canal Vitrine (Cliente):** monta a sacola → gera pedido com status `awaiting_payment` → reserva estoque por prazo configurável → direciona para atendimento via WhatsApp / pagamento manual Pix.
2. **Canal Painel (`/admin` — Equipe):** equipe pode lançar uma venda manual diretamente (`manual_sale`).
3. **Confirmação de Pagamento:** ao confirmar pagamento manualmente (ou futuramente via webhook de gateway que implementa `IPaymentGateway`), é emitido o evento `order.paid` (`IOrderPaidEvent`).
4. **Reações Desacopladas:**
   - `InventoryEventsListener` (`@OnEvent('order.paid')`) efetiva a baixa definitiva do estoque reservado e emite `stock.deducted`.
   - `FinanceEventsListener` (`@OnEvent('order.paid')`) calcula totais/margens com `Precision.round` e registra o lançamento de receita e custo estimado, emitindo `finance.entry.recorded`.
   - `MailModule` (futuro listener) envia confirmação transacional ao cliente via Resend.

| Evento | Payload | Emissor | Consumidores |
| :--- | :--- | :--- | :--- |
| `order.created` | `orderId`, `items`, `channel`, `expiresAt` | `OrdersService` | Reserva de estoque / Notificação |
| `order.paid` | `IOrderPaidEvent` | `OrdersService` / Webhook | `InventoryEventsListener`, `FinanceEventsListener` |
| `order.cancelled` | `orderId`, `reason`, `items` | `OrdersService` | Liberação de reserva |
| `stock.deducted` | `IStockDeductedEvent` | `InventoryEventsListener` | Auditoria / Alertas de ruptura |
| `finance.entry.recorded` | `IFinanceEntryRecordedEvent` | `FinanceEventsListener` | Relatórios / Dashboard |

---

## 4. Modelagem de Domínio Planejada

- **Categories & Collections (`isActive`):** taxonomia por uso/ambiente (`decoração`, `mesa posta`, `bolsas`) e coleções editoriais (ex.: `primeiros nós`).
- **Products (`ProductSchema`):** suporta os 3 cenários oficiais do catálogo:
  - `unique` — peça única (`currentStock = 1`), selo `peça única`, esgota automaticamente após reserva/venda.
  - `simple_color` — variação simples de cor com preço único (ex.: *cachepô cascata*).
  - `composite_matrix` — matriz cor × tamanho de kit com preço escalonado e disponibilidade assimétrica (ex.: *porta-guardanapo folhagem*).
  - Inclui ficha técnica (`dimensions`, `materials`, `composition`) e `artisanNotes` dinâmicas.
- **Users & RBAC (`IAuthUser`):** papéis `ADMIN`, `OPERATOR` e `CUSTOMER`. Autenticação via JWT em cookies `HttpOnly` gerenciados pelo BFF (`/api/auth/*`).
- **Orders (`IOrder`):** `status` (`awaiting_payment`, `paid`, `preparing`, `ready_for_pickup`, `shipped`, `delivered`, `cancelled`), `channel` (`storefront`, `manual_admin`), `fulfillmentMethod` (`pickup_lafaiete`, `pickup_congonhas`, `shipping`), `paymentMethod` (`pix_manual`, `future_gateway`).
- **StockMovements (próxima fase):** trilha imutável de entradas, reservas, liberações e baixas usando `Precision`.
- **FinanceEntries (próxima fase):** receitas, custos de material, taxas futuras e margens calculadas com `Precision`.

---

## 5. Arquitetura do Frontend (`Frontend/`)

### Stack
- Next.js 16 (App Router, `output: 'standalone'`, container base `node:22-slim` com `sharp@0.35.6`)
- React 19
- Tailwind CSS v4 + Shadcn UI (tema único solar/terroso)
- TanStack React Query (`@tanstack/react-query`)
- Redux Toolkit (`@reduxjs/toolkit`, `react-redux`) + Web Storage (`localStorage` SSR-safe)
- Alias `@/*` → `./src/*`

### Route Groups
- `src/app/(store)/` — vitrine pública (`/`), página institucional (`/sobre`) e área do cliente (`/conta` — *meus pedidos*).
- `src/app/(admin)/` — painel administrativo (`/admin`) para gestão de catálogo, estoque, vendas manuais e financeiro.
- `src/app/api/` — camada BFF (`health`, `catalog/featured`, `auth/session`).

### Regras Inegociáveis de UI/UX & BFF
1. **Sem cores genéricas nem hex estáticos em `.tsx`:** proibido usar `#hex` ou utilitários `gray-*`, `slate-*`, `zinc-*` em componentes React. Todo estilo vem dos tokens semânticos em `src/app/globals.css`.
2. **Padrão BFF:** nenhuma chamada HTTP externa a partir de Client Components (`'use client'`). Toda comunicação com o Backend passa por `src/app/api/*` (client) ou `src/lib/bff/backend-client.ts` (`server-only`).
3. **Auditoria `belezura`:** antes de concluir alterações em `.html`, `.css`, `.js`, `.tsx`, `.liquid`, invocar o subagente `belezura` em modo somente-leitura e aguardar decisão do usuário antes de aplicar sugestões.

### Checklist Obrigatório (React Query + Next.js App Router)
Implementado em `src/lib/query/get-query-client.ts` e `src/features/catalog/queries/catalog.queries.ts`:
1. No servidor, `getQueryClient()` cria uma nova instância por requisição.
2. No navegador, `getQueryClient()` retorna o singleton `browserQueryClient`.
3. `staleTime` acima de zero (`60 * 1000` ms) nos dois lados.
4. Prefetch (Server Component) e hook `useQuery` (Client Component) importam o mesmo `queryOptions`.
5. O Server Component desidrata via `<HydrationBoundary state={dehydrate(queryClient)}>` e o Client Component renderiza o dado.
6. `dehydrate.shouldRedactErrors` retorna `false` no Next.js.
7. Streaming sem `await` inclui consultas `pending` na desidratação (`defaultShouldDehydrateQuery(query) || query.state.status === 'pending'`).
8. Persistência em storage utiliza exclusivamente `defaultShouldDehydrateQuery` (`storageDehydrateOptions`).

### Design System `trem de nó` (Fonte de Verdade)
- Baseado em `Docs/identidade_visual_e_design_system_trem_de_n.md` (cores com contraste WCAG validado), complementado pelo token **Verde-Folha (`#ADAA73`)** e pela fonte manuscrita **`Architects Daughter`** (para `feito à mão`) vindos de `Docs/TREM DE NO-BASE VISUAL.jpeg`.
- **Paleta:** Terracota `#A85434`, Terracota Hover `#8E4428`, Areia `#EFE6D5`, Oliva `#A9A46B`, Verde-Folha `#ADAA73`, Café `#523626`, Café Muted `#7A5C4B`, Off-White Quente `#FAF7F2`, Branco Suave `#FFFFFF`, Borda Sutil `#DFD4C0`.
- **Tipografia:** `Quicksand` (`--font-display`), `Plus Jakarta Sans` (`--font-editorial`), `DM Sans` (`--font-sans`), `Architects Daughter` (`--font-handwriting`).
- **Tema único:** solar/terroso, sem dark mode.
