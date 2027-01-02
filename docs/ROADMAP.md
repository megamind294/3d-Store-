# Immersive 3D Shop Roadmap

Status values: `Planned`, `In progress`, `Blocked`, `Review`, `Complete`.

The roadmap advances only from repository evidence and verification. A new automation run or calendar day does not change milestone status.

| Milestone | Status | Exit evidence |
| --- | --- | --- |
| 0. Product design and architecture | Complete | Approved design, staged roadmap, asset ledger, repository conventions recorded. |
| 1. Runnable foundation and first 3D scene | Complete | Clean install/build; CI; responsive shell; navigable procedural showroom; WebGL and reduced-motion fallback. |
| 2. Persisted catalog/API and product inspection | Complete | PostgreSQL/Prisma migration and seed; validated catalog services; search/filter; shared product inspection; scene markers use persisted product IDs. |
| 3. Cart and inventory-aware simulated checkout | Complete | Persistent cart; server repricing; idempotent guest checkout; transactional stock decrement; conflict/concurrency tests; secure receipt recovery; shared rate limits; explicit no-payment messaging. |
| 4. Customer/admin authentication and authorization | Complete | Email/password registration/login/logout; secure revocable sessions; account-owned history; server-verified admin role; shared-persistence rate limits; safe admin bootstrap; authorization tests. |
| 5. Product, inventory, and order administration | Complete on PR stack | Repository-managed media; validated product lifecycle; append-only inventory/admin audit; protected order workflow; transactional cancellation restock; focused integration/E2E tests. |
| 6. Polish, accessibility, performance, and delivery | In progress | WCAG 2.2 AA verification; mobile/touch/keyboard/reduced-motion and runtime WebGL-failure fallback; asset audit; measured budgets; deployment/runbook docs; full clean verification. |

## Milestone 0 checklist

- [x] Repository identity and write permission verified for `megamind294/3d-Store-`.
- [x] Repository confirmed empty before initialization.
- [x] Product intent, non-goals, architecture, trust boundaries, and test strategy documented.
- [x] Six implementation stages and evidence-based exit criteria documented.
- [x] Asset attribution ledger created.
- [x] Design accepted through the subsequent explicit instruction to build the project.

## Current milestone review

Milestone 4 is complete on the verified PR stack. Milestone 5 is implemented and CI-verified on the open PR stack. Full browser end-to-end verification remains in Milestone 6. The stack is not yet merged.

## Progress log

### 2026-12-16 — Milestone 0 started

- Verified the exact public repository exists with admin/push permission.
- Confirmed there were no branches, commits, pull requests, or CI runs.
- Local HTTPS cloning was unavailable because the execution environment reported a self-signed certificate chain; GitHub connector access remained available for repository initialization.
- Selected a single Next.js full-stack application with isolated 3D and domain-service boundaries.
- Recorded the security model, accessibility fallback, asset policy, test strategy, and staged roadmap.
- Resolved builder-review decisions: guest checkout before authentication, PLN-only integer money, immediate stock decrement and cancellation restock, idempotency, local email/password authentication, repository-managed media, append-only audit history, and WCAG 2.2 AA acceptance.

### 2026-12-17 — Milestone 1 implementation ready for remote review

- Added the locked Next.js 16.5.3 / React 19.3.1 foundation and pull-request CI on Node.js 24.
- Verified Three.js 0.187.0, React Three Fiber 9.8.2, and Drei 10.7.9 peer compatibility before implementation. TypeScript was pinned to 6.0.3 for `eslint-config-next` compatibility; ESLint was pinned to 9.39.5 for its bundled plugin peer ranges.
- Built an original procedural technology showroom with bounded keyboard navigation, orbit/touch controls, clickable product displays, and synchronized HTML product inspection.
- Added default list mode, WebGL capability handling, reduced-motion reporting, and a renderer error boundary that preserves the complete catalog.
- Local verification before publication: clean install, lint, TypeScript, 11 component/unit tests, and optimized production build all pass. Remote CI is still required before milestone completion.
- Known scope boundary: milestone 1 uses six in-memory preview products. Server-owned catalog data and real persistence begin in milestone 2; cart and simulated checkout begin in milestone 3.
- Published commit `1787c2647d0d9cb902fbb0334157c9c5d071a184` on `feat/milestone-1-foundation` and opened pull request #1.
- GitHub Actions `Quality gates` run 50117514475 completed successfully for the pull request implementation commit; milestone 1 exit evidence is satisfied.

### 2026-12-18 — Milestone 2 implementation ready for remote database verification

- Added Prisma 7.10.1 with the PostgreSQL adapter, an initial migration, non-negative price/stock constraints, five categories, six published products, and one unpublished test fixture in the idempotent seed.
- Replaced client-owned preview prices and inventory with server-owned catalog records and stable persisted IDs shared by the HTML catalog and 3D scene.
- Added strict decimal-only Zod validation, parameterized Prisma search/category/availability/price/sort filters, bounded 24-item pagination, and a controlled catalog API that validates before opening the database.
- Added server-rendered URL filter and pagination controls, empty/error states, synchronized HTML/3D selection, and availability-only public inventory output.
- Independent review identified and the implementation now addresses unsafe database-test targeting, production connection-pool reuse, exact-stock disclosure, permissive numeric parsing, fractional-price controls, missing real-repository coverage, and one-way scene selection state.
- Local verification passes with 34 unit/component tests; four PostgreSQL integration tests are intentionally skipped because this host has neither PostgreSQL nor Docker. The integration suite requires a dedicated `TEST_DATABASE_URL`; GitHub Actions provisions PostgreSQL 16, seeds twice to prove idempotency, and runs those tests before milestone completion.
- Published commit `dccc049381ffdec8bb2a39244ff0c7e47e06c2c5` on `feat/milestone-2-catalog` and opened stacked pull request #2 against the still-open Milestone 1 branch.
- GitHub Actions `Quality gates` run 50353758981 completed successfully, including PostgreSQL migration, two consecutive seeds, all four database integration tests, lint, typecheck, the complete test suite, and production build. Milestone 2 exit evidence is satisfied.

### 2026-12-19 — Milestone 3 cart foundation ready for remote verification

- Added a strict cart domain that accepts at most 50 unique product IDs, bounds each quantity to 1–20, rejects client price fields, and validates before database construction.
- Added PostgreSQL-backed authoritative cart quotes with PLN integer-grosz totals and structured unavailable, out-of-stock, and insufficient-stock conflicts without exposing exact inventory.
- Added versioned local persistence containing IDs and quantities only, plus add/update/remove/clear controls and recovery from corrupt data, storage failures, invalid quantities, quote failures, and malformed responses.
- Added an accessible cart drawer with keyboard close/focus restoration, server-refreshed prices, an accurate item count, and explicit “Simulated checkout — no payment is taken” copy.
- Clean local verification passes: Prisma schema validation/client generation, lint, typecheck, 60 tests; five PostgreSQL integration tests are intentionally skipped until isolated CI, and the optimized production build succeeds.
- Scope remains honest: this slice does not create orders, decrement stock, issue receipt tokens, or implement idempotent checkout. Milestone 3 stays `In progress`.
- Published commit `3aca303ad06975031f84f55228c26239b83cf66d` on `feat/milestone-3-cart` and opened stacked pull request #3 against the Milestone 2 branch.
- GitHub Actions `Quality gates` run 50518571863 completed successfully, including PostgreSQL migration/seed, all five database integration tests, lint, typecheck, the complete test suite, and production build. The cart-foundation slice is verified.

### 2026-12-20 — Milestone 3 transactional checkout implementation

- Added PostgreSQL order, immutable line-item snapshot, and append-only status-history persistence with database constraints for PLN money and quantities.
- Added a strict guest checkout boundary accepting only a UUID idempotency key, product IDs, and bounded quantities; cross-site mutations and client-owned price/total fields are rejected before database work.
- Added serializable order creation with conditional stock decrements, bounded serialization retries, unique idempotency, deterministic high-entropy receipt tokens, and SHA-256-only token persistence.
- Added focused unit/API tests plus isolated PostgreSQL tests for server-owned totals, stock decrement, idempotent replay, all-or-nothing rollback, receipt hashing, and concurrent final-unit contention.
- Published commit `87a2e610c97d5b1fce85aaba0a4e3749062d641f` on `feat/milestone-3-checkout` and opened stacked pull request #4 against the verified cart branch.
- GitHub Actions `Quality gates` run 50656885612 completed successfully, including PostgreSQL migration/seed, all nine database integration tests (four checkout and five cart/catalog), lint, typecheck, 85 tests overall, and production build.
- Milestone 3 remains `In progress`: checkout/receipt UI, browser receipt-token persistence, and shared-persistence mutation rate limiting remain.

### 2026-12-21 — Milestone 3 simulated checkout experience

- Enabled checkout only from a fresh, conflict-free authoritative quote and added review, submission, conflict, uncertain-failure retry, and receipt states inside the accessible cart dialog.
- Persisted a UUID idempotency key before submission and reused it for the same cart after uncertain failures, preventing a customer retry from creating a second order.
- Added strict checkout-response parsing with line/total equation checks; the cart clears only after a validated successful response.
- Added a bounded browser-only receipt-token ledger, recent receipt references, explicit no-payment language, responsive receipt styling, and focus movement for review/receipt transitions.
- Added focused storage and component coverage for corruption/quota handling, cart-change key rotation, successful persistence, inventory conflict preservation, same-key retry, and malformed-success containment.
- Published commit `4f8fc01681f9a5b9c6e2625f6ed86edd5d15cf46` on `feat/milestone-3-checkout-ui` and opened stacked pull request #5 against the verified checkout-backend branch.
- GitHub Actions `Quality gates` run 50859220522 completed successfully, including PostgreSQL migration/seed, all 101 tests, lint, typecheck, and production build.
- Milestone 3 remains `In progress`: token-backed guest receipt recovery and shared-persistence mutation rate limiting remain.

### 2026-12-22 — Milestone 3 receipt recovery and shared limits

- Added a strict same-origin `POST /api/receipts` lookup that accepts the private token only in the request body, hashes it before querying, and returns only the matching immutable order snapshot.
- Added atomic fixed-window PostgreSQL rate-limit buckets for checkout and receipt lookup, with expired-bucket cleanup and stable `429`/`Retry-After` responses.
- HMAC-pseudonymized client identifiers before persistence; raw forwarded/real addresses and receipt tokens are never stored in rate-limit records.
- Connected device-local receipt references to recovery UI with loading, rate-limit, unavailable, strict-response validation, and verified receipt states.
- Added focused route/domain/component tests and isolated PostgreSQL tests for two-client shared exhaustion, concurrent limit enforcement, window recovery, valid-token lookup, and wrong-token isolation.
- Published commit `a4823d6154ed652289c9bcdad7ea3cbcb04ae330` on `feat/milestone-3-receipts-rate-limit` and opened stacked pull request #6 against the verified checkout-UI branch.
- GitHub Actions `Quality gates` run 51123783725 completed successfully, including both migrations, idempotent seed, all 122 tests (12 PostgreSQL integration tests), lint, typecheck, and production build.
- Milestone 3 advanced to `Complete`; every listed exit criterion now has repository and remote-CI evidence.

### 2026-12-23 — Milestone 4 authentication foundation

- Added normalized email/password customer registration, login, logout, and current-session endpoints; public registration has no role input and always creates a customer.
- Added salted parameter-versioned `scrypt` password hashes and constant-time verification, including equal-cost verification for unknown accounts.
- Added opaque 256-bit session tokens with SHA-256-only persistence, seven-day expiry, PostgreSQL revocation, `HttpOnly`/`SameSite=Lax` cookies, and production `Secure` cookies.
- Added same-origin mutation checks, no-store responses, generic login failures, and PostgreSQL-shared registration/login limits using the existing HMAC-pseudonymized client identity boundary.
- Added transactional account/initial-session creation plus focused domain/API tests and isolated PostgreSQL tests for hashed persistence, uniqueness, cross-client login/session lookup, revocation, and expiry.
- Published implementation commit `9e021e5cf33547082b148ecd93be0b9c754febe8` and opened stacked pull request #7 against the verified Milestone 3 branch.
- GitHub Actions `Quality gates` run 51395552896 completed successfully with the new migration, idempotent seed, all 132 tests (including 15 PostgreSQL integration tests), lint, typecheck, and production build.
- The authentication foundation is remotely verified. Milestone 4 remains `In progress`: account-owned order history/browser UI and safe administrator bootstrap/role enforcement remain.

### 2026-12-24 — Account-owned checkout and order history API

- New signed-in checkouts associate orders with the account resolved from the server session. Existing guest orders are not claimed or reassigned.
- Checkout replays require the same account (or guest context) as the original order. Account history returns up to 20 recent order snapshots, always scoped to the session account and never cached.
- The existing receipt-token flow remains a separate bearer-access path for individual receipts; account history never returns those tokens or idempotency keys.
- Added route and PostgreSQL coverage. Verify the full suite on the stacked PR; local Git cloning was blocked by TLS certificate validation.
- Next: customer-facing account and history UI, safe admin bootstrap, and server-side role enforcement.

### 2026-12-25 — Customer-facing account experience

- Added a storefront account link and responsive account screen for registration, sign-in, sign-out, and recent simulated orders.
- The screen keeps credentials out of browser storage and relies on the existing server session and current-account history endpoints. Guest receipts stay separate.
- Added component coverage for registration, session recovery, order details, sign-out, and error states. Full verification runs on the stacked pull request.
- Remaining in Milestone 4: safe administrator bootstrap and server-side role enforcement.

### 2026-12-26 — Administrator identity boundary

- Added an operator-only, create-only administrator provisioning command: no seed credentials, public endpoint, promotion of existing accounts, or session issuance.
- Added a reusable guard that reads the live role on each authorization check and a non-cacheable, read-only access probe. Future product and order operations must authorize server-side at their own boundary.
- Added route coverage and PostgreSQL tests for account collisions, live role changes, and revocation. [PR #10](https://github.com/megamind294/3d-Store-/pull/10) passed [Quality gates](https://github.com/megamind294/3d-Store-/actions/runs/51982068932), including PostgreSQL, lint, typecheck, tests, and production build. Milestone 4 is complete on the open PR stack; next is Milestone 5.

### 2026-12-27 — Protected product lifecycle API

- Added admin-only product listing (25 per page), draft creation, metadata edits, publishing, and archiving. Stock and scene placement cannot be set through this API; new products start at zero stock and appear in the normal catalog after publishing.
- Product changes and their audit snapshots commit together, using the administrator identity resolved from the server session. No physical product deletion or audit-edit operation is exposed.
- No deployment or production data change. Verify the integration suite on the stacked PR; follow up with stock adjustments and inventory audit, browser administration, and order workflows.

### 2026-12-28 — Stock adjustments and manual inventory history

- Administrator-only POST /api/admin/inventory adjusts a draft or active product by a bounded signed quantity, with a required reason and the expected stock from the admin product list. Stale or out-of-range requests return 409; refresh before attempting another adjustment.
- Stock and actor-attributed before/after history commit together in PostgreSQL. GET /api/admin/inventory?productId=…&offset=0 returns up to 25 recent manual adjustments. The API only appends or reads history; this is not a reconciliation ledger for checkout, cancellation, or seed operations.
- Verify migration and concurrent-adjustment coverage in the stacked PR. Browser product/inventory management and order administration remain.

### 2026-12-29 — Browser product and inventory administration

- Added a server-gated /admin page with a category selector, product pagination, draft creation, metadata edits, publishing, and confirmed archiving.
- Added stock adjustment controls using the last displayed quantity and a required reason, plus recent manual history. Failed or uncertain updates require a fresh product read before retrying. Existing APIs retain independent role checks.
- Added browser component coverage for access denial and stale stock recovery. Order management and repository-managed product media remain separate work.

### 2026-12-30 — Simulated order administration API

- Added admin-only order listing with status filtering and bounded pages; list responses omit customer identifiers, idempotency keys and receipt credentials.
- Added guarded order transitions: placed to processing or cancelled, and processing to completed or cancelled. Completed and cancelled orders are terminal.
- Cancellation restores reserved units in the same PostgreSQL transaction as the state change and attributed order history. Stale transitions and stock overflow roll back. Cancellation history lives with the order, separate from manual adjustment history.
- Added API and PostgreSQL integration coverage. Browser order controls and repository-managed product media remain in Milestone 5.
- Replaced the fixed-date session expiry fixture with relative time so the existing authentication suite remains valid as the calendar advances.

### 2026-12-31 — Browser order management

- Added a server-gated /admin/orders workspace with status filtering, pagination, order lines and recent history. Each API call continues to enforce its own role check.
- Browser controls share the backend transition rules, confirm cancellation explicitly, and require a fresh read after conflicts or uncertain mutation outcomes. Nothing is charged or refunded.
- Added component tests for filtering, terminal orders, cancellation confirmation and stale-state recovery. Repository-managed product media remains in Milestone 5.

### 2027-01-01 — Repository-managed product illustrations

- Added original local SVG artwork for the six seeded display products, recorded in the asset ledger.
- The detail panel in list and 3D modes resolves images from a versioned stable-ID allowlist. Product metadata changes do not break artwork links. New products without an entry retain the text inspection panel.
- No upload endpoint, external image requests, or dependency changes. To add art for another product, commit its SVG, update the registry and asset ledger, and run the tests.
- [PR #16](https://github.com/megamind294/3d-Store-/pull/16) passed [Quality gates](https://github.com/megamind294/3d-Store-/actions/runs/53172476952). Milestone 5 implementation is complete on the open stack; full browser end-to-end verification remains. Next: Milestone 6 browser, accessibility, performance and delivery verification.

### 2027-01-02 — Runtime WebGL recovery

- A runtime graphics-context loss switches to the conventional catalog, retains the selected product, and returns focus to Browse products if it was inside the scene. Re-entering 3D explicitly creates a fresh scene.
- Component regression dispatches a non-bubbling canvas loss event and checks focus, selection, announcement, and retry. This is not a physical GPU or mobile-browser test.
- Next: real browser smoke/checkout/admin scenarios, mobile and accessibility review, measured performance budgets, and rollout documentation. No deployment performed.
