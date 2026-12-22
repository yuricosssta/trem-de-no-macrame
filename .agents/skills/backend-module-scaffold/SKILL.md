---
name: backend-module-scaffold
description: >-
  Step-by-step runbook to create a new NestJS domain module in Backend/ following all
  trem-de-no-macrame non-negotiable rules (Repository isolation, BaseRepository soft delete,
  toObjectId, Precision, Zod v4 + ZodValidationPipe, I* interfaces, EventEmitter2, dynamic AppModule).
  Use when asked to add or scaffold a Backend feature/module.
---

# Backend Module Scaffold (`Backend/`)

Follow the existing reference module at `Backend/src/modules/catalog/`.

## Steps

1. **Create folder layout** under `Backend/src/modules/<feature>/`:
   - `interfaces/<feature>.interface.ts` — define DI token (`export const <FEATURE>_REPOSITORY = Symbol(...)`) and PascalCase `I*` interfaces (enforced by ESLint).
   - `dto/<feature>.dto.ts` — define **Zod v4** schemas and inferred types (`z.infer<typeof schema>`).
   - `schemas/<entity>.schema.ts` — Mongoose schema with `isActive: { type: Boolean, default: true }` and `currentStock` when applicable.
   - `<feature>.repository.ts` — extends `BaseRepository<Entity>` (`src/common/repositories/base.repository.ts`), uses `QueryFilter<T>` (Mongoose v9, **not** `FilterQuery<T>`), `toObjectId(id)`, and `softDelete(id)` (never hard delete).
   - `<feature>.service.ts` — injects `<FEATURE>_REPOSITORY` via `@Inject(...)` (**zero** imports from `mongoose` or `@nestjs/mongoose`). Uses `Precision` (`src/common/utils/precision.util.ts`) for all monetary/stock math. Emits domain events from `src/common/events/domain-events.ts` via `EventEmitter2` when needed.
   - `<feature>.controller.ts` — validates every input payload (`@Body`, `@Query`, `@Param`) with `new ZodValidationPipe(schema)` (`ZodType<T>`).
   - `<feature>.module.ts` — registers Mongoose feature cleanly (mirror `CatalogModule.register(withDatabase)` if the module must boot when `MONGODB_URI` is empty in dev).
   - `<feature>.service.spec.ts` — unit test mocking the `I<Feature>Repository` interface.

2. **Wire the module** in `Backend/src/app.module.ts`.

3. **Update docs & env**: if adding domain events, endpoints, or env vars, update `Backend/src/config/env.schema.ts`, `Backend/.env.example`, and `documento-arquitetura-vivo.md`.

4. **Verify**:
   ```bash
   bash .agents/skills/verify-monorepo/scripts/verify.sh backend
   ```
   Remember that `pnpm run lint` runs ESLint with `--fix` — inspect `git diff` afterward.
