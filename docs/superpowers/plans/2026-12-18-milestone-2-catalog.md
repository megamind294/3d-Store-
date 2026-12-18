# Milestone 2 Persisted Catalog and Inspection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace milestone-1 preview products with a PostgreSQL/Prisma catalog, validated search/filter API, server-rendered conventional catalog, and scene inspection bound to persisted product IDs.

**Architecture:** PostgreSQL is the source of truth. Prisma owns schema, migration, seed, and repository mapping; a Zod-validated catalog service accepts URL/API inputs and returns presentation-safe product records. The server page and route handler share that service, while the existing client-only scene receives the same persisted records as the HTML catalog.

**Tech Stack:** Node.js 24, Next.js 16.5.3, React 19.3.1, TypeScript 6.0.3, Prisma/Prisma Client/PG adapter 7.10.1, PostgreSQL 16 in CI, Zod 4.6.7, Vitest 5.1.2.

**Spec:** `docs/superpowers/specs/2026-12-16-immersive-3d-shop-design.md`

## Global Constraints

- Prices remain PLN integer grosz; the database enforces non-negative price and stock.
- PostgreSQL is authoritative; no client-supplied price, stock, or total is trusted.
- Catalog pagination is 24 items; filters and pagination live in the URL and work without JavaScript.
- Product slugs and SKUs are unique; scene placement references persisted product IDs.
- No checkout, authentication, admin mutations, external assets, paid services, or production credentials in milestone 2.

## Review Focus

- Malformed, repeated, or extreme query parameters return a safe validation response instead of an exception or unbounded query.
- Search text is treated as data and passed through Prisma filters, never interpolated into SQL.
- Empty catalog and unavailable database states keep a useful conventional interface.
- Products without scene coordinates remain inspectable in HTML and are simply omitted from the 3D scene.
- Direct product selection remains synchronized between the HTML catalog and canvas via persisted IDs.

---

### Task 1: PostgreSQL schema, migration, seed, and CI database

**Files:**
- Create: `prisma/schema.prisma`, `prisma/migrations/20261218182300_catalog/migration.sql`, `prisma/seed.ts`, `prisma.config.ts`, `.env.example`
- Create: `lib/catalog/seed-data.ts`, `lib/db/prisma.ts`
- Modify: `package.json`, `package-lock.json`, `.gitignore`, `.github/workflows/ci.yml`
- Test: `tests/catalog.integration.test.ts`

**Interfaces:**
- Produces: generated `PrismaClient`, process-wide `getPrisma(): PrismaClient`, six published stable product IDs plus one unpublished integration fixture, categories, price/stock constraints, and an isolated CI PostgreSQL service.

- [x] Add integration tests asserting seed records, unique slugs, integer prices, inventory, categories, scene coordinates, unpublished-product exclusion, safe mapping, and real repository filters.
- [x] Require a dedicated `TEST_DATABASE_URL`; skip locally when absent and provision an isolated PostgreSQL database in CI.
- [x] Add compatible locked dependencies and the PostgreSQL Prisma schema, SQL migration, idempotent seed, and lazy PG-adapter client.
- [x] Run Prisma format/validate/generate locally; run migration, seed, and integration test in CI PostgreSQL.
- [x] Commit with `feat: add persisted product catalog schema`.

### Task 2: Validated catalog query service and API

**Files:**
- Create: `lib/catalog/types.ts`, `lib/catalog/query.ts`, `lib/catalog/repository.ts`, `lib/catalog/prisma-repository.ts`, `app/api/products/route.ts`
- Test: `tests/catalog-query.test.ts`, `tests/catalog-api.test.ts`

**Interfaces:**
- Produces: `parseCatalogQuery(input): CatalogQuery`, `listCatalog(repository, input): Promise<CatalogPage>`, `PrismaCatalogRepository`, and `GET /api/products`.

- [x] Write failing tests for defaults, trimmed search, category/availability/sort filters, bounded pages, invalid ranges, repository mapping, API 200, validation 400, and database 503.
- [x] Confirm failures are caused by missing catalog interfaces.
- [x] Implement minimal Zod validation, repository boundary, Prisma filters, pagination metadata, and route responses.
- [x] Run focused tests and the full suite.
- [x] Commit with `feat: add validated catalog API`.

### Task 3: Server-rendered filtering and persisted inspection

**Files:**
- Create: `components/shop/CatalogFilters.tsx`, `components/shop/StorefrontPage.tsx`
- Modify: `app/page.tsx`, `components/shop/ProductFallback.tsx`, `components/shop/StorefrontExperience.tsx`, `components/scene/ShopScene.tsx`, `components/scene/Showroom.tsx`
- Delete: `components/shop/products.ts`
- Test: `tests/catalog-ui.test.tsx`, `tests/showroom.test.tsx`, `tests/storefront.test.tsx`

**Interfaces:**
- Consumes: `CatalogPage` and persisted IDs from Tasks 1–2.
- Produces: GET filter form, server-rendered results/status, synchronized inspection, and scene markers derived from persisted coordinates.

- [x] Write failing component tests for URL filter fields, empty results, persisted product inspection, and omission of coordinate-less products from scene markers.
- [x] Refactor the page and experience components to consume catalog records supplied by the server service.
- [x] Preserve WebGL, reduced-motion, renderer-failure, keyboard, touch, and list-mode behavior.
- [x] Run focused and full quality gates.
- [x] Commit with `feat: connect storefront to persisted catalog`.

### Task 4: Delivery evidence and stacked pull request

**Files:**
- Modify: `README.md`, `docs/ROADMAP.md`, this plan

**Interfaces:**
- Produces: exact setup/migration/seed instructions, verified checks, limitations, and a stacked PR targeting `feat/milestone-1-foundation` while PR #1 remains open.

- [x] Run clean install, Prisma format/validate/generate, lint, typecheck, tests, production build, and diff check.
- [x] Request whole-branch review and fix Critical/Important findings.
- [x] Publish the reviewed branch, open a stacked PR, and inspect GitHub PostgreSQL CI.
- [x] Mark milestone 2 complete only when remote migration, seed, integration test, and quality gates pass.
- [x] Commit with `docs: record milestone 2 delivery evidence`.
