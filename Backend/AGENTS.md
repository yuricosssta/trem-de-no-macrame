# Backend/AGENTS.md — Regras de Engenharia

Escopo: API **NestJS v11**, **Mongoose v9** (driver `mongodb ~7.9`), **Zod v4**, **EventEmitter2**, **Cloudflare R2**, **Resend**, deploy serverless na **Vercel** (`vercel.json` → `dist/serverless.js`). Alias `tsconfig`: `src/*` → `./src/*`.

## Regras Inegociáveis

1. **Repositories isolam o banco:** `Services` (`src/**/*.service.ts`) **nunca** importam ou instanciam `Model` do Mongoose nem `@nestjs/mongoose` (regra garantida em `eslint.config.mjs`). Apenas `Repositories` acessam o banco.
2. **ObjectIds seguros:** todo ID do MongoDB é validado e instanciado via `toObjectId(id)` em [`src/common/utils/object-id.util.ts`](./src/common/utils/object-id.util.ts) (`new Types.ObjectId(id)`).
3. **Precisão monetária e de estoque:** todo cálculo financeiro ou de estoque **deve** usar `Precision` em [`src/common/utils/precision.util.ts`](./src/common/utils/precision.util.ts) (`round`, `add`, `subtract`, `multiply`, `divide`, `toCents`, `fromCents`).
4. **Sem hard delete:** nunca use `deleteOne`, `deleteMany`, `findByIdAndDelete` ou `findOneAndDelete`. Toda exclusão é *soft delete* via `isActive: false` (`BaseRepository.softDelete`), bloqueada quando `currentStock !== 0` (`ConflictException`).
5. **Validação Zod v4:** todo payload de entrada (body/query/params) passa por schema Zod + `ZodValidationPipe` ([`src/common/pipes/zod-validation.pipe.ts`](./src/common/pipes/zod-validation.pipe.ts)) antes do controller. Use `ZodType<T>` (não `ZodSchema`).
6. **Interfaces com prefixo `I`:** o ESLint exige PascalCase começando com `I` (`^I[A-Z]`) em toda `interface`.
7. **Mongoose v9 typing:** use `QueryFilter<T>` (não `FilterQuery<T>`).
8. **Eventos e integrações desacopladas:**
   - Eventos de domínio centralizados em [`src/common/events/domain-events.ts`](./src/common/events/domain-events.ts) via `EventEmitter2` (`order.created`, `order.paid`, `order.cancelled`, `stock.deducted`, `finance.entry.recorded`).
   - Storage (`IStorageProvider` → `R2StorageProvider` / `NoopStorageProvider`), e-mail (`IMailProvider` → `ResendMailProvider` / `NoopMailProvider`) e pagamento (`IPaymentGateway` → `ManualPaymentGateway`) sempre injetados via tokens de DI, com fallback seguro quando credenciais não estiverem no `.env`.
9. **Compatibilidade Serverless:** mantenha `src/app.factory.ts` compartilhado entre `src/main.ts` e `src/serverless.ts`. Em `AppModule`, mantenha registro dinâmico seguro quando `MONGODB_URI` estiver vazio em dev.

## Onde Ficam os Utilitários Base

- Repositório base: `src/common/repositories/base.repository.ts` e `src/common/interfaces/base-repository.interface.ts`
- Validação de env: `src/config/env.schema.ts`
- Providers globais: `src/infrastructure/storage/`, `src/infrastructure/mail/`, `src/infrastructure/payment/`
- Módulo de referência: `src/modules/catalog/`

## Checklist Antes de Concluir

- `bash ../.agents/skills/verify-monorepo/scripts/verify.sh backend` (executa guards + `lint --fix`, `typecheck`, `build` e `jest`).
- Use `pnpm --dir Backend audit --prod` ao alterar dependências.
- Para criar novos módulos, siga `.agents/skills/backend-module-scaffold/SKILL.md`.
