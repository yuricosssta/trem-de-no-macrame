---
name: frontend-feature-scaffold
description: >-
  Step-by-step runbook to add a new page, component, or data-fetching feature in Frontend/
  using Next.js 16 App Router, BFF routes, TanStack React Query SSR hydration, Tailwind v4
  semantic tokens, and mandatory belezura UX audit. Use when building Frontend features.
---

# Frontend Feature Scaffold (`Frontend/`)

Follow the existing patterns in `Frontend/src/features/catalog/`, `Frontend/src/app/api/`, and `Frontend/src/components/store/`.

## Steps

1. **Choose Route Group:**
   - Public storefront / customer area: `Frontend/src/app/(store)/<route>/page.tsx`
   - Internal admin panel: `Frontend/src/app/(admin)/admin/<route>/page.tsx`

2. **Implement BFF + Server Fetcher (never call Backend directly from client):**
   - Add typed server-only fetcher in `Frontend/src/lib/bff/backend-client.ts` (`import 'server-only'`).
   - Add Route Handler in `Frontend/src/app/api/<resource>/route.ts` with Zod v4 validation for query/body params.

3. **Share `queryOptions` for SSR + Client Hydration:**
   - Create/update `Frontend/src/features/<feature>/queries/<feature>.queries.ts` exporting a `queryOptions(...)` factory.
   - In the Server Component:
     - Obtain a fresh instance via `getQueryClient()` (`Frontend/src/lib/query/get-query-client.ts`).
     - `await queryClient.prefetchQuery(...)` (for core business/SEO) or kick off streaming without `await`.
     - Wrap Client Component with `<HydrationBoundary state={dehydrate(queryClient)}>`.
   - In the Client Component (`'use client'`):
     - Import the **same** `queryOptions` and call `useQuery(...)`, fetching `/api/<resource>` in the browser.
     - Derive state directly from props/`searchParams` (avoid synchronous `setState` in `useEffect` and never access `ref.current` during render).

4. **UI & Design System Compliance:**
   - Use **only** semantic tokens from `Frontend/src/app/globals.css` — zero hex literals and zero `gray-*`, `slate-*`, `zinc-*` in `.tsx`.
   - Use `TremDeNoLogo` (`@/components/brand/TremDeNoLogo`) for brand marks (`tone="on-terracota"` on terracotta backgrounds).
   - Provide `min-h-11` (`44px+`) touch targets, `focus-visible:ring-2`, loading skeletons, and friendly Portuguese error/empty states.

5. **Verify:**
   ```bash
   bash .agents/skills/verify-monorepo/scripts/verify.sh frontend
   ```

6. **Mandatory UX Audit (`belezura`):**
   - Before finishing, invoke the read-only `belezura` skill/subagent passing all created or edited `.html`, `.css`, `.js`, `.tsx`, or `.liquid` files.
   - Present the audit report to the user and wait for approval before applying any suggested fixes.
