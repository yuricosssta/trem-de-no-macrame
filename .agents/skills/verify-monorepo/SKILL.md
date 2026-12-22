---
name: verify-monorepo
description: >-
  Runs static architectural guardrails (no root package.json, no hex or gray/slate/zinc in TSX,
  no external calls in Client Components, no hard deletes, no Mongoose imports in Services,
  Docker Compose YAML validity) plus lint, typecheck, build, and tests for Backend and Frontend.
  Use before completing any code change in trem-de-no-macrame.
---

# Verify Monorepo — Guardrails & Validation

Use this skill to validate changes against all non-negotiable rules of the `trem-de-no-macrame` monorepo.

## Usage

Run [verify.sh](./scripts/verify.sh) from the repository root with one target argument:

- `bash .agents/skills/verify-monorepo/scripts/verify.sh guards` — fast static rule checks only (no build/tests).
- `bash .agents/skills/verify-monorepo/scripts/verify.sh backend` — guards + Backend `lint --fix`, `typecheck`, `build`, `jest`.
- `bash .agents/skills/verify-monorepo/scripts/verify.sh frontend` — guards + Frontend `lint --fix`, `typecheck`, `next build`.
- `bash .agents/skills/verify-monorepo/scripts/verify.sh all` — full validation across both subprojects (default).

## Interpreting Failures

1. **Hex / `gray-*` / `slate-*` / `zinc-*` in `Frontend/src/**/*.tsx`:** replace with semantic tokens from `Frontend/src/app/globals.css`.
2. **External URL in `'use client'` files:** route through a BFF handler in `Frontend/src/app/api/*` and call `src/lib/bff/backend-client.ts` server-side.
3. **Hard delete in `Backend/src/**/*.ts`:** replace with `BaseRepository.softDelete` (`isActive: false`, checking `currentStock === 0`).
4. **Mongoose import in `*.service.ts`:** move database queries into a Repository class injected via a DI token.
5. **Google Fonts timeout during `next build` in offline sandbox:** report the network block clearly or retry build with network access if permitted.

Remember: `pnpm run lint` runs ESLint with `--fix` and may modify files automatically. Always inspect `git status` / `git diff` after running.
