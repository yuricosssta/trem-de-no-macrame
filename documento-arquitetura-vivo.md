# Documento de Arquitetura Vivo — trem de nó

> **Status:** Fundação + Autenticação/RBAC implementados  
> **Última atualização:** 2026-12-29  
> **Marca:** `trem de nó` · `feito à mão`  
> **Origem:** Conselheiro Lafaiete (MG) & Congonhas (MG) — referência estética em Morro de São Paulo (BA)

---

## 1. Visão Geral do Produto

A plataforma atende simultaneamente:
1. **Vitrine virtual pública (`(store)`)** — navegação por uso/ambiente (`decoração`, `mesa posta`, `bolsas`, `coleções`), página institucional (`/sobre`), seleção de variações (peça única, cor simples e matriz cor × tamanho de kit com preço escalonado), sacola persistida localmente, revisão dedicada do pedido (`/revisao`) e área de cliente (`/conta` — *meus pedidos*).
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
- **Deploy Serverless:** Vercel nativa para NestJS (`vercel.json` com `"framework": "nestjs"`, `buildCommand: "pnpm run build"` e `outputDirectory: "dist"` a partir de `src/main.ts`, mantendo `src/app.factory.ts` compartilhado com `src/serverless.ts`).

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
| `user.invited` | `IUserInvitedEvent` | `AuthService` | Auditoria / Notificação de acesso interno |

---

## 4. Autenticação, RBAC e Proteção de Dados (`AuthModule`)

### Fluxo de Autenticação
- **Equipe interna (`ADMIN`, `CATALOG`, `SALES`, `FINANCE`) e `ADMIN_EMAILS`:** login **exclusivamente via Google OAuth 2.0** (Authorization Code + PKCE S256 server-side no BFF `/api/auth/google` → `/api/auth/google/callback`). O Backend valida assinatura RS256, `iss`, `aud`, `exp` e `email_verified` do `id_token` usando o JWKS oficial do Google (`GoogleTokenVerifier`).
- **Clientes (`CUSTOMER`):** cadastro inicial via Google OAuth. Na tela `/conta/dados`, podem definir/alterar senha local (`crypto.scrypt` + `timingSafeEqual`) para futuros logins via e-mail + senha (`/api/auth/login`), com fluxo completo de recuperação de senha (`/esqueci-senha` → Resend → `/redefinir-senha`).
- **Sessão & Revogação:** Access JWT HS256 (15 min) + Refresh Token rotacionado (7 dias) mantidos em cookies `HttpOnly` (`tremdeno_session` e `tremdeno_refresh`). `tokenVersion` + SHA-256 do refresh token no MongoDB garantem revogação imediata em logout, troca de senha, alteração de papel, inativação ou detecção de reuso.

### Matriz RBAC (`ROLE_PERMISSIONS`)
| Papel | Escopo | Permissões |
| :--- | :--- | :--- |
| `ADMIN` | Total + gestão de usuários (`/admin/usuarios`) | Todas (`catalog:*`, `inventory:*`, `orders:*`, `finance:*`, `users:manage`, `profile:self`) |
| `CATALOG` | Catálogo & estoque | `catalog:read/write`, `inventory:read/write`, `profile:self` |
| `SALES` | Vendas manuais & reservas Pix | `catalog:read`, `inventory:read`, `orders:read/write`, `profile:self` |
| `FINANCE` | Financeiro & leitura de pedidos | `orders:read`, `finance:read/write`, `profile:self` |
| `CUSTOMER` | Área do cliente (`/conta`, `/conta/dados`) | `profile:self` |

- `ADMIN_EMAILS` (lista separada por vírgula no `Backend/.env`) garante papel `ADMIN` automático e protege essas contas contra rebaixamento ou inativação no painel.
- Em `/admin/usuarios`, o `ADMIN` cadastra qualquer papel interno (promovendo contas `CUSTOMER` existentes e desabilitando senha local), altera papéis, inativa/reativa (soft delete com `isActive: false`) e dispara convite via Resend.

### Criptografia de Dados Cadastrais em Repouso
- `phone`, `cpf` e `address` (`zipCode`, `street`, `number`, `complement`, `neighborhood`, `city`, `state`) são criptografados com **AES-256-GCM** (`DATA_ENCRYPTION_KEY` de 32 bytes hex no `Backend/.env`, IV aleatório de 12 bytes + auth tag por registro) de forma transparente em `UsersMongoRepository`.
- E-mail e nome permanecem indexados para login único e listagem administrativa.
- **Otimização de descriptografia:** `JwtAuthGuard` / `verifyAccessToken()` consultam o usuário via `findRecordById(id, { decryptSensitive: false })` (com projeção Mongoose excluindo campos `*Encrypted`), evitando descriptografar `phone`, `cpf` e `address` em requisições que não consomem esses dados. A descriptografia ocorre apenas em `GET /api/v1/auth/me`, `GET/PATCH /api/v1/users/me/profile`, fluxos de login/refresh e `POST /api/v1/orders`.

### Rotas BFF de Autenticação, Perfil e Gestão
- `GET /api/auth/google`, `GET /api/auth/google/callback`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `GET /api/auth/session`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- `GET/PATCH /api/users/me/profile`, `POST /api/users/me/password`
- `GET/POST /api/admin/users`, `PATCH /api/admin/users/[id]`, `PATCH /api/admin/users/[id]/status`
- `GET /api/cep/[cep]` (proxy server-side para ViaCEP)

### Variáveis de Ambiente de Auth & Criptografia
- **Backend:** `FRONTEND_URL`, `JWT_SECRET`, `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_SECONDS`, `DATA_ENCRYPTION_KEY`, `ADMIN_EMAILS`, `GOOGLE_CLIENT_ID` (defaults de dev de `JWT_SECRET` e `DATA_ENCRYPTION_KEY` são rejeitados em `NODE_ENV=production`).
- **Frontend:** `APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

### Proteção de Rotas Frontend
- `Frontend/src/proxy.ts` (Next.js 16) intercepta `/admin/:path*`, `/conta/:path*` e `/revisao/:path*` e redireciona visitantes sem cookies para `/entrar?next=...`.
- Validação real de sessão e papel é sempre executada no servidor (`getServerSession()` em Server Components/Layouts, `fetchMyProfileServer()` em `/revisao` e guards `JwtAuthGuard`/`RolesGuard`/`PermissionsGuard` no Backend).

---

## 5. Modelagem de Domínio Planejada

- **Categories & Collections (`categories`, `collections` — `isActive`):** taxonomia dinâmica no MongoDB com seed automático (`decoração`, `mesa posta`, `bolsas` e coleção `primeiros nós`). CRUD completo em `/admin/produtos` com soft delete bloqueado quando há produtos ativos vinculados.
- **Products (`ProductSchema`):** suporta os 3 cenários oficiais do catálogo:
  - `unique` — peça única (`currentStock <= 1`), selo `peça única`, esgota automaticamente após reserva/venda.
  - `simple_color` — variação simples de cor com preço único (ex.: *cachepô cascata*).
  - `composite_matrix` — matriz cor × tamanho de kit com preço escalonado e disponibilidade assimétrica (ex.: *porta-guardanapo folhagem*).
  - Inclui `images` (upload via Cloudflare R2 com fallback `NoopStorageProvider` e ilustração SVG na vitrine), `unitCost` privado por variante (exposto apenas em `/api/v1/admin/catalog/*`), ficha técnica (`dimensions`, `materials`, `composition`) e `artisanNotes` dinâmicas.
  - Inativação via soft delete (`isActive: false`), bloqueada com `409 ConflictException` enquanto `currentStock !== 0`.
- **Users & RBAC (`IAuthUser`, `IUserRecord`):** papéis `ADMIN`, `CATALOG`, `SALES`, `FINANCE` e `CUSTOMER` (implementado em `src/modules/auth/`). Autenticação via Google OAuth (PKCE) e e-mail/senha apenas para clientes, com cookies `HttpOnly` gerenciados pelo BFF.
- **Orders (`orders` — implementado em `src/modules/orders/`):** `status` (`awaiting_payment`, `paid`, `preparing`, `ready_for_pickup`, `shipped`, `delivered`, `cancelled`), `channel` (`storefront`, `manual_admin`), `fulfillmentMethod` (`pickup_lafaiete`, `pickup_congonhas`, `shipping`), `paymentMethod` (`pix_manual`, `future_gateway`), validade de reserva configurável (`ORDER_RESERVATION_HOURS=24`). O `BagDrawer` cuida apenas da sacola e encaminha para a rota protegida **`/revisao`**, que carrega o perfil via SSR (`GET /api/v1/users/me/profile` — descriptografia única no carregamento), permite revisar itens, escolher entrega, editar/completar dados inline (`nome + WhatsApp` para retirada; `+ CPF válido + endereço completo` para `shipping`, salvando via `PATCH /api/users/me/profile` em 1 clique antes de `POST /api/orders`), selecionar pagamento (estrutura extensível iniciando com `pix_manual`) e adicionar observações (`notes`). No login Google com destino `/revisao`, o callback vai direto para `/revisao` sem desvio prévio para `/conta/dados?onboarding=1`. A API continua validando completude e retornando `422 INCOMPLETE_PROFILE` se incompleto. Dados sensíveis copiados para o pedido (`customerPhoneEncrypted`, `customerCpfEncrypted`, `shippingAddressEncrypted`) são criptografados com **AES-256-GCM** (`DATA_ENCRYPTION_KEY`) e `customerCpf`/`unitCost` nunca são expostos na API do cliente.
- **StockMovements (`stock_movements` — implementado em `src/modules/inventory/`):** trilha imutável append-only de entradas (`inbound`), saídas manuais (`manual_out`), ajustes (`adjustment`), reservas (`reservation`), liberações (`release`) e baixas por venda (`sale_deduction`) usando `Precision`. Cada variante em `products` mantém `currentStock` e `reservedStock`. `InventoryEventsListener` reage a `order.paid` e `order.cancelled`.
- **FinanceEntries (`finance_entries` — implementado em `src/modules/finance/`):** receitas automáticas idempotentes via `FinanceEventsListener` (`@OnEvent('order.paid')`), lançamentos manuais de despesas/receitas extras, estorno lógico (soft delete) para lançamentos manuais e DRE simplificada com `Precision` (receita bruta, custo estimado de peças, despesas operacionais, taxas, lucro líquido e margem %).

---

## 6. Arquitetura do Frontend (`Frontend/`)

### Stack
- Next.js 16 (App Router, `output: 'standalone'`, container base `node:22-slim` com `sharp@0.35.6`)
- React 19
- Tailwind CSS v4 + Shadcn UI (tema único solar/terroso)
- TanStack React Query (`@tanstack/react-query`)
- Redux Toolkit (`@reduxjs/toolkit`, `react-redux`) + Web Storage (`localStorage` SSR-safe)
- Alias `@/*` → `./src/*`

### Route Groups
- `src/app/(store)/` — vitrine pública (`/`), detalhes de peça (`/produto/[slug]`), revisão/reserva de pedido (`/revisao`), página institucional (`/sobre`), autenticação (`/entrar`, `/esqueci-senha`, `/redefinir-senha`) e área do cliente (`/conta`, `/conta/dados`).
- `src/app/(admin)/` — painel administrativo (`/admin`, `/admin/produtos`, `/admin/estoque`, `/admin/pedidos`, `/admin/financeiro`, `/admin/usuarios`) protegido por RBAC para gestão de catálogo, estoque, vendas manuais, financeiro e usuários internos.
- `src/app/api/` — camada BFF (`health`, `catalog/featured`, `catalog/products/[slug]`, `orders/*`, `auth/*`, `users/me/*`, `admin/users/*`, `admin/catalog/*`, `admin/inventory/*`, `admin/orders/*`, `admin/finance/*`, `cep/[cep]`).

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
