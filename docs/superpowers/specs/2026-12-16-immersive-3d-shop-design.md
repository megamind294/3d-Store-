# Immersive 3D Shop — Product and Architecture Design

## Intent

Build a portfolio-grade technology shop that feels like entering a contemporary physical store while remaining a dependable commerce application. Visitors can navigate a polished 3D interior, inspect products, search and filter the catalog, maintain a cart, and complete a simulated checkout. The same catalog and purchase flow must remain fully usable through a conventional interface on mobile devices, with reduced motion, or when WebGL is unavailable.

This project demonstrates production-minded frontend engineering, 3D interaction, backend ownership of commerce rules, accessible fallbacks, and secure administration. It is not intended to accept real money.

## Goals

- Deliver a distinctive but usable 3D technology-store experience with shelves, product displays, guided camera navigation, and clickable products.
- Keep search, filtering, product inspection, cart, and simulated checkout usable without the 3D scene.
- Store products, prices, inventory, orders, and users in PostgreSQL through Prisma.
- Make the server authoritative for prices, inventory availability, and order totals.
- Provide authenticated customer operations and role-protected product, inventory, and order administration.
- Support desktop, touch/mobile, keyboard navigation, reduced motion, and a WebGL-free fallback.
- Use only original or appropriately licensed assets, with every external asset recorded in the attribution ledger.
- Keep the repository reproducible, tested, documented, and free of secrets.

## Non-goals

- Real payment processing, charging cards, shipping fulfilment, or tax/legal compliance.
- Marketplace/multi-vendor behavior.
- AI recommendations, chatbots, or other invented AI features.
- Paid SaaS dependencies required to run the core project.
- Photorealism at the expense of performance, accessibility, or maintainability.

## Anti-goals

- A 3D demo disconnected from the catalog, cart, or backend.
- Client-trusted prices, totals, roles, or inventory.
- A desktop-only experience that becomes unusable on touch devices or low-power hardware.
- Unlicensed models, textures, fonts, audio, or copied branded product artwork.
- Claiming a checkout, deployment, test, or security guarantee that has not been verified.

## Constraints and project calls

- The repository is `megamind294/3d-Store-`, including the trailing hyphen.
- The initial concept is a fictional contemporary technology shop. Product names, branding, and visual assets will be original unless attribution explicitly permits otherwise.
- Checkout is simulated. The server creates an order and adjusts inventory transactionally; it never contacts a payment processor.
- The initial store currency is PLN only. Product prices are integer grosz values; mixed-currency carts and conversion are out of scope.
- The first delivery target is a single deployable application plus PostgreSQL. Exact package versions will be selected and compatibility-checked during the foundation milestone using current official documentation and lockfile verification.
- Local development will support a containerized PostgreSQL option. Production secrets belong in environment variables and never in Git.
- The 3D scene is progressive enhancement, not the sole route to shop functionality.

## Approaches considered

### 1. Next.js full-stack application — selected

Use one TypeScript Next.js application. Server components and route handlers expose the catalog and protected mutations; Prisma owns database access; a client-only React Three Fiber scene renders the shop. Conventional catalog and cart routes share the same server data and domain types.

**Trade-offs:** the smallest operational footprint and clearest portfolio story, with type sharing and one CI pipeline. The 3D scene must be isolated carefully from server rendering and bundle loading.

### 2. React SPA plus separate Node API

Use Vite/React for the storefront and a separate Fastify or Express service for PostgreSQL access.

**Trade-offs:** a strong service boundary and independent deployment, but more configuration, duplicated build/deployment work, cross-origin concerns, and little immediate benefit for one portfolio application.

### 3. Next.js storefront plus separate API service

Use Next.js for the UI while moving commerce operations to a second backend service.

**Trade-offs:** closest to a larger production topology, but adds infrastructure and failure modes before the project needs independent scaling.

The selected full-stack Next.js approach best matches the goal: real backend boundaries without unnecessary deployment complexity. Domain services will remain isolated so a future API extraction is possible without rewriting the UI.

## User experience

### Storefront shell

The landing shop route contains a compact header with brand, search, category filters, cart count, and an explicit switch between **Explore in 3D** and **Browse products**. The site detects WebGL capability and the user's reduced-motion preference before loading the 3D bundle. Detection suggests a mode but never traps the user in it.

### 3D mode

- A clean technology showroom with a central aisle, category zones, shelving, display tables, lighting, and clear wayfinding.
- Guided orbit/walk navigation with constrained camera bounds; keyboard controls on desktop and touch controls on mobile.
- Focusable product markers and a visible control guide. Selecting a product opens the shared product-inspection panel rather than a 3D-only detail view.
- Search/filter results visually highlight relevant displays and provide a direct conventional results list.
- Reduced-motion mode disables camera flights and non-essential animation.
- If WebGL initialization or asset loading fails, the application preserves the route and offers the product-list view with a plain explanation.

### Conventional mode

- Server-backed product grid with search, category, price, availability, and sort controls.
- Product detail/inspection route or drawer with image, description, specifications, stock status, price, and add-to-cart action.
- The same cart and checkout routes used by 3D mode.
- Full keyboard and screen-reader operation independent of canvas content.

### Cart and simulated checkout

- Cart state persists locally for convenience, using product IDs and requested quantities only.
- Every cart summary refreshes authoritative product data from the server.
- Checkout submits product IDs and quantities. The server re-reads prices and inventory, calculates totals, validates quantities, and creates the order in one database transaction.
- Milestone 3 permits guest simulated checkout so the prescribed checkout milestone does not depend on milestone 4 authentication. A guest receives a high-entropy receipt token stored only in that browser; it is not a public sequential lookup key. Milestone 4 adds account-owned order history and associates new authenticated orders with the server session.
- Every checkout request carries a unique idempotency key. Replaying the same successful request returns the same order without decrementing stock twice.
- The UI clearly labels the flow **Simulated checkout — no payment is taken**.
- Inventory conflicts return structured item-level errors so the user can revise the cart.

### Customer and administration

- Guests may browse and maintain a local cart.
- Authenticated customers can place simulated orders and view only their own order history.
- Authentication uses local email/password registration, login, and logout for this portfolio demonstration. External identity providers, email verification, and password-reset email delivery are out of scope; the UI states those limitations without exposing credentials.
- Admin routes require a server-verified `ADMIN` role.
- Admins can create/update/archive products, adjust inventory with a recorded reason, and move orders through permitted statuses.
- Destructive or status-changing actions require confirmation and are validated again on the server.
- Product media is repository-managed: admins select from approved asset keys already present in the attribution ledger and may edit accessible alt text. Arbitrary URL entry and file uploads are out of scope.

## Architecture

### Application boundaries

1. **Presentation:** Next.js routes, shared accessible components, responsive catalog/cart/admin UI.
2. **3D experience:** dynamically loaded React Three Fiber scene, input adapters, camera constraints, product markers, and performance quality tiers.
3. **Domain services:** catalog queries, cart validation, checkout, inventory adjustments, authentication/authorization, and order-state transitions. These functions accept validated inputs and contain no UI logic.
4. **Persistence:** Prisma repositories and PostgreSQL transactions.
5. **Validation and contracts:** shared schemas at every mutation boundary; responses use stable error codes and do not expose internal errors.

### Proposed repository layout

```text
app/
  (shop)/                 # 3D shop, catalog, product, cart, checkout
  account/                # customer profile and orders
  admin/                  # protected product, inventory, order screens
  api/                    # route handlers where HTTP endpoints are useful
components/
  shop/                   # conventional storefront components
  scene/                  # client-only 3D components and controls
  ui/                     # accessible primitives
lib/
  auth/                   # session and authorization helpers
  catalog/                # catalog domain service and validation
  checkout/               # total calculation and transactional checkout
  inventory/              # stock adjustments and audit rules
  orders/                 # order queries and state transitions
  db/                     # Prisma client and repositories
prisma/
  schema.prisma
  seed.ts
public/
  assets/                 # optimized project-owned or attributed assets
tests/
  unit/ integration/ e2e/
docs/
  ROADMAP.md
  ASSET_ATTRIBUTION.md
```

### Data model

- `User`: id, email, password hash/session identity, role, timestamps.
- `Category`: id, slug, name, display order.
- `Product`: id, slug, name, description, specifications JSON, price in integer grosz, status, category, approved media keys/alt text, 3D placement metadata, timestamps.
- `Inventory`: product ID, available quantity, version/timestamp.
- `InventoryAdjustment`: product, delta, reason, actor, timestamp.
- `Order`: id, optional customer, guest receipt-token hash, idempotency key, status, fixed `PLN` currency, subtotal/total in integer grosz, timestamps.
- `OrderItem`: order, product reference, immutable product name/price snapshots, quantity, line total.
- `OrderStatusHistory`: order, previous/new status, actor, timestamp.
- `AdminAudit`: actor, entity type/id, action, before/after JSON, timestamp.

Product deletion is archival once referenced by an order. Order item snapshots preserve historical accuracy when a product changes.

Quantities are positive bounded integers, stock may never be negative, money calculations use safe integer arithmetic, normalized emails and product slugs are unique, and database constraints back these rules. The initial seeded catalog is paginated in groups of 24; filters and pagination live in the URL and remain usable without JavaScript.

### Inventory and order lifecycle

- Successful simulated checkout immediately decrements available stock; there is no separate reservation state.
- Order states are `PLACED`, `PROCESSING`, `COMPLETED`, and `CANCELLED`.
- Allowed transitions are `PLACED → PROCESSING`, `PLACED → CANCELLED`, `PROCESSING → COMPLETED`, and `PROCESSING → CANCELLED`.
- Cancellation restores each item's stock exactly once in the same transaction as the status change. Completed orders cannot be cancelled or restocked.
- Every status change creates append-only history. Admin product lifecycle and inventory mutations create append-only audit records with actor, timestamp, and before/after values.

## API and trust rules

- Read endpoints may expose only public product fields and derived availability.
- Mutation inputs are schema-validated and reject unknown/invalid shapes.
- The browser never submits a trusted price or total. Any such fields are ignored or rejected.
- Checkout runs within a PostgreSQL transaction and uses an inventory concurrency strategy chosen and tested during milestone 3.
- A unique idempotency constraint prevents duplicate orders. Concurrent checkout tests must prove stock never becomes negative and a replay never decrements it twice.
- Customer order queries always scope by the authenticated user ID on the server.
- Admin authorization is checked inside the server operation, not only in route middleware or hidden navigation.
- Authentication responses use generic credential errors. Passwords are hashed with a current memory-hard algorithm selected during milestone 4.
- Sessions use `HttpOnly`, `Secure` in production, and `SameSite=Lax` or stricter cookies with bounded expiry, logout revocation, and role lookup that reflects admin-role removal. State-changing browser requests enforce same-origin/CSRF protection appropriate to the selected authentication library and reject invalid origin/token requests with a stable authorization error.
- Login, registration, checkout, guest receipt lookup, and admin mutations use rate limits that work across application processes through shared persistence. Tests cover limit exhaustion and recovery.
- No shared/default admin credential is committed. An explicit one-time bootstrap command promotes an existing user using an environment-supplied email and records the action; production bootstrap secrets are never stored in Git.
- Logs exclude passwords, session tokens, and unnecessary customer data.

## 3D and performance strategy

- Load the scene only after mode selection/capability checks; keep the conventional catalog server-renderable.
- Use instancing for repeated shelves/fixtures, compressed geometry/textures where supported, and bounded lighting/shadows.
- Provide quality tiers based on device capability, with a conservative mobile default.
- Set measurable budgets during milestone 6 for JavaScript, texture/geometry memory, frame pacing, and Core Web Vitals; record the measured environment and results.
- Dispose of scene resources on route changes and test repeated navigation for leaks.
- Product placement metadata references catalog product IDs so scene interactions cannot drift from the backend catalog.

## Accessibility and resilient fallback

The target is WCAG 2.2 AA for the conventional storefront, authentication/account, cart/checkout, and administration paths.

- Every product reachable in 3D is also represented by a synchronized semantic DOM control in the same logical product order and reachable without interacting with the canvas.
- Canvas controls have documented keyboard equivalents and never create a keyboard trap.
- Focus moves predictably into and out of product inspection panels.
- Search/filter status uses accessible announcements.
- Motion follows `prefers-reduced-motion`, with user override persisted locally.
- Milestone 6 verifies contrast, visible focus, logical keyboard order, focus restoration, error identification, screen-reader operation, 200% text zoom, 400% reflow, and WCAG 2.2 target-size behavior across storefront, authentication/account, checkout, and admin.
- Initial WebGL failure, context loss after startup, asset failure, and slow loading lead to a reachable conventional product list while preserving cart, query/filter state, focus intent, and an explicit mode switch.

## Asset policy

- Prefer procedural geometry, project-created models/textures, CSS/HTML UI, and permissively licensed assets.
- Record asset name, author, source URL, license, required attribution, local path, and modification notes in `docs/ASSET_ATTRIBUTION.md` before merging the asset.
- Keep source/license evidence where the license permits; do not add assets with unclear provenance.
- Do not copy real technology-company branding or product artwork merely for realism.

## Testing and quality gates

- **Unit:** money arithmetic, validation, permissions, order transitions, camera/input helpers.
- **Integration:** Prisma catalog queries, inventory adjustments, idempotent checkout transaction and concurrency behavior, cancellation restock, customer/admin data isolation, session revocation, and persistent rate limits.
- **Component:** search/filter, product inspection, cart conflict handling, mode fallback, accessible dialogs.
- **End-to-end:** browse in list mode, select a 3D marker where browser support allows, persist cart, complete simulated checkout, view customer order, administer product/inventory/order, and verify authorization failures.
- **CI:** formatting/lint, type checking, unit/integration tests, production build, database migration validation, and focused browser tests.
- Each milestone records exact commands and results; unavailable infrastructure is reported as a blocker, not inferred as passing.

## Delivery stages

1. **Foundation and first 3D scene:** runnable Next.js/TypeScript project, CI, responsive shell, dynamic 3D showroom, constrained navigation, capability/reduced-motion fallback, initial original procedural fixtures.
2. **Persisted catalog and product inspection:** PostgreSQL/Prisma schema and seed, validated catalog API/services, search/filter, shared inspection UI, scene markers bound to real product IDs.
3. **Cart and inventory-aware simulated checkout:** persistent cart, authoritative repricing, idempotent guest simulated checkout, transactional stock decrement, conflict UI, secure guest receipt token, customer-facing no-payment language.
4. **Authentication and authorization:** local email/password customer/admin accounts, secure revocable sessions, account-owned order history, server-side ownership and role checks, protected account/admin routes, persistent abuse-sensitive controls, safe admin bootstrap.
5. **Product and order administration:** repository-managed product media, product lifecycle, inventory adjustment and admin audit history, order search/detail/status workflow, transactional cancellation restock, validation and confirmations.
6. **Polish and verified delivery:** visual refinement, original/licensed asset audit, mobile/touch/keyboard/reduced-motion work, performance budgets and measurements, complete test matrix and deployment/runbook documentation.

Milestones advance only when their acceptance criteria are demonstrated. Calendar days or automation runs do not advance status by themselves.

## Definition of complete

- All six stages satisfy their recorded acceptance criteria.
- Production build, migrations, automated checks, and documented critical manual checks pass in a clean environment.
- The simulated checkout never charges money and the UI states that clearly.
- Server authority for price, inventory, totals, customer ownership, and admin role has integration coverage.
- The complete shopping flow works without WebGL and with keyboard navigation/reduced motion.
- Asset attribution is complete and contains no unresolved provenance.
- Setup, architecture, security decisions, limitations, and delivery instructions are truthful and reproducible.

## Remaining builder decisions

During implementation, the builder may choose exact compatible package versions, a current maintained authentication library, testing utilities, deployment target, and concrete performance budgets. Each choice must use official documentation available at that milestone, be recorded in an architecture decision or milestone note, and preserve the trust/accessibility constraints above.
