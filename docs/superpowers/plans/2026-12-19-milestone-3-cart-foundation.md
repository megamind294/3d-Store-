# Milestone 3 Authoritative Cart Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a versioned browser-persisted cart whose prices and availability are always refreshed from PostgreSQL before display.

**Architecture:** The browser stores only bounded product IDs and quantities. A strict cart-quote service validates the request, loads active products through a repository, and calculates integer-grosz line totals and subtotal from server-owned prices. A client provider owns persistence while an accessible cart drawer consumes the quote endpoint; order creation and stock mutation remain a separate Milestone 3 slice.

**Tech Stack:** Next.js 16.5.3, React 19.3.1, TypeScript 6.0.3, Zod 4.6.7, Prisma/PG adapter 7.10.1, Vitest 5.1.2.

**Spec:** `docs/superpowers/specs/2026-12-16-immersive-3d-shop-design.md`

## Global Constraints

- The client never persists or submits a trusted price, stock value, subtotal, or total.
- Currency remains fixed to PLN and all calculations use integer grosz.
- Each quantity is an integer from 1 through 20; a cart contains at most 50 unique products and rejects duplicate IDs at the API boundary.
- Missing, inactive, out-of-stock, and insufficient-stock products produce structured item conflicts without exposing exact inventory.
- This slice never creates an order, decrements inventory, processes payment, or claims checkout completion.

## Review Focus

- Corrupt or obsolete local storage must recover to an empty cart without breaking the storefront.
- Repeated product IDs, unknown keys, excessive quantities, and oversized carts must receive a controlled 400 response before database construction.
- The server must ignore any client-supplied price-like fields and calculate every line from persisted prices.
- A cart containing a missing or inactive product must remain editable and show an item-level conflict.
- Opening and closing the drawer must preserve keyboard reachability and expose an accurate cart count.

---

### Task 1: Validated authoritative cart quote

**Files:**
- Create: `lib/cart/types.ts`, `lib/cart/query.ts`, `lib/cart/prisma-repository.ts`, `app/api/cart/quote/route.ts`
- Test: `tests/cart-query.test.ts`, `tests/cart-api.test.ts`, `tests/cart.integration.test.ts`

**Interfaces:**
- Produces: `parseCartInput(input): CartInput`, `quoteCart(repository, input): Promise<CartQuote>`, `PrismaCartRepository`, and `POST /api/cart/quote`.

- [x] Write failing tests for bounded inputs, duplicate rejection, authoritative line totals, missing/inactive conflicts, API 200/400/503, and real PostgreSQL mapping.
- [x] Run focused tests and confirm failure because cart interfaces do not exist.
- [x] Implement the minimal types, validation, repository, quote service, and controlled route response.
- [x] Run focused tests and the existing suite.
- [x] Commit with `feat: add authoritative cart quote`.

### Task 2: Versioned persistence and accessible cart UI

**Files:**
- Create: `lib/cart/storage.ts`, `components/cart/CartProvider.tsx`, `components/cart/CartStatus.tsx`
- Modify: `components/shop/StorefrontPage.tsx`, `components/shop/ProductFallback.tsx`, `app/globals.css`
- Test: `tests/cart-storage.test.ts`, `tests/cart-ui.test.tsx`, `tests/catalog-ui.test.tsx`, `tests/storefront.test.tsx`

**Interfaces:**
- Consumes: `POST /api/cart/quote` and catalog product IDs.
- Produces: `useCart()`, versioned `nova-cart-v1` persistence, add/update/remove/clear actions, header count, and an accessible quote-backed drawer.

- [x] Write failing tests for corrupt-storage recovery, quantity bounds, persistence, add/update/remove, drawer semantics, authoritative quote rendering, and explicit simulated-checkout copy.
- [x] Run focused tests and confirm failure because provider/storage/UI do not exist.
- [x] Implement the minimal storage reducer, provider, product action, status trigger, and drawer.
- [x] Run focused tests and the complete suite.
- [x] Commit with `feat: add persistent cart experience`.

### Task 3: Verification and stacked delivery

**Files:**
- Modify: `README.md`, `docs/ROADMAP.md`, this plan

**Interfaces:**
- Produces: accurate Milestone 3 progress evidence and a stacked PR targeting `feat/milestone-2-catalog`.

- [x] Run clean install, Prisma validate/generate, lint, typecheck, tests, build, and diff check.
- [x] Review the whole branch and fix Critical/Important findings.
- [x] Publish the reviewed branch, open a stacked PR, and inspect PostgreSQL-backed GitHub Actions.
- [x] Keep Milestone 3 `In progress`; checkout transaction, idempotency, receipt token, and stock decrement remain.
- [x] Commit with `docs: record cart foundation evidence`.
