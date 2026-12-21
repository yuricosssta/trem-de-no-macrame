# Backend — trem de nó

API construída com **NestJS v11**, **Mongoose**, **Zod**, **EventEmitter2**, **Cloudflare R2** e **Resend**, preparada para deploy serverless único na **Vercel** (`vercel.json` → `dist/serverless.js`).

## Regras Inegociáveis

1. **Repositories isolam o banco:** `Services` **nunca** importam ou instanciam `Model` do Mongoose; apenas `Repositories` acessam o MongoDB. Essa regra é garantida automaticamente via ESLint (`no-restricted-imports` em `src/**/*.service.ts`).
2. **ObjectIds sempre validados:** todo ID do MongoDB é validado e instanciado com `new Types.ObjectId(id)` via helper `toObjectId(id)` (`src/common/utils/object-id.util.ts`).
3. **Mitigação de ponto flutuante:** todos os cálculos monetários e de estoque **devem** usar `Precision` (`src/common/utils/precision.util.ts`, ex.: `Precision.round`).
4. **Sem hard delete:** exclusões são sempre *soft delete* via `isActive: false`, condicionadas a `currentStock === 0` (`ConflictException` caso haja saldo).
5. **Validação Zod:** todo payload de entrada é validado com DTOs Zod + `ZodValidationPipe` antes dos controllers.
6. **Convenção de interfaces:** o ESLint exige prefixo `I` em PascalCase (`I*`) para todas as interfaces.
7. **Alias tsconfig:** `src/*` → `./src/*`.
8. **Lint com `--fix`:** `pnpm run lint` executa `eslint` com `--fix` (edita arquivos automaticamente).

## Scripts

```bash
pnpm install        # instala dependências (use sempre pnpm)
pnpm run start:dev  # dev com watch na porta 3001
pnpm run lint       # eslint --fix
pnpm run typecheck  # tsc --noEmit
pnpm run build      # compila para dist/
pnpm run test       # testes unitários com Jest
```

## Endpoints Iniciais

- `GET /health` — status da API, estado da conexão MongoDB e providers ativos (`storage`, `mail`).
- `GET /api/v1/catalog/featured` — catálogo inicial em destaque (com filtro opcional `?category=` e `?collection=`).
- `GET /api/v1/catalog/categories` — lista de categorias por uso/ambiente e coleções.
