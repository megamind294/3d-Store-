# Immersive 3D Shop

A portfolio storefront for **NOVA**, a contemporary technology shop. It combines an original procedural 3D showroom with a PostgreSQL-backed conventional catalog that remains usable when WebGL is unavailable or the customer prefers a list.

> This is a demonstration project. Checkout will be simulated and will never process a payment or charge a customer.

## Current experience

- Responsive Next.js storefront shell with an explicit no-payment notice.
- Client-only React Three Fiber showroom with original shelves, display tables, lighting, and six clickable product displays.
- Bounded `W A S D` movement, arrow-key turning, `Esc` reset, and orbit/touch controls.
- Reduced-motion detection without automatic camera animation.
- Semantic product inspection outside the canvas, available by default and after WebGL or scene failure.
- PostgreSQL/Prisma catalog with database-owned prices, stock, categories, and stable scene placement IDs.
- Server-rendered search, category, stock, price, sort, and pagination controls that work without JavaScript.
- Validated `GET /api/products` responses with bounded 24-item pages and controlled error responses.
- Versioned browser cart persistence that stores only product IDs and quantities, with bounded add/update/remove controls.
- Authoritative `POST /api/cart/quote` repricing from PostgreSQL, item-level availability conflicts, and an accessible cart drawer.
- Transactional `POST /api/checkout` order creation with server-owned totals, atomic stock decrement, idempotent retries, immutable product snapshots, and hashed guest receipt tokens.
- Accessible simulated-checkout review and receipt states with retry-safe browser idempotency, cart preservation on failures, and a bounded device-local receipt-token ledger.
- Token-backed guest receipt recovery through same-origin POST requests, plus atomic PostgreSQL-shared checkout and receipt rate limits with HMAC-pseudonymized client identifiers.
- Local email/password customer accounts with salted `scrypt` hashes, opaque seven-day `HttpOnly` sessions, PostgreSQL revocation, same-origin mutations, and shared registration/login limits.
- Locked dependencies, pull-request CI, component tests, type checking, linting, and a production-build gate.

The completed checkout flow is simulated and never processes a payment. The storefront includes a customer account page and account-owned order history. Administrators use the same sign-in, but are created only through the operator command below. Product and order administration remain Milestone 5.

## Run locally

Requirements: Node.js 24.15 or newer, npm, and PostgreSQL 16 or newer.

```bash
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Copy `.env.example` to `.env` and replace its local connection string before running the database commands. Add separate private `RECEIPT_TOKEN_SECRET` and `RATE_LIMIT_SECRET` values containing at least 32 random characters; keep them stable and never commit them. Production must run behind a trusted proxy that overwrites `X-Forwarded-For` or `X-Real-IP` before requests reach the application. Open `http://localhost:3000`. The conventional catalog is the initial experience. If WebGL is available, choose **Explore in 3D**.

Database integration tests never use `DATABASE_URL`. Set `TEST_DATABASE_URL` to a dedicated, disposable PostgreSQL database after applying the migration and seed there; the CI workflow provisions this isolated database automatically. Never point `TEST_DATABASE_URL` at a development, staging, or production database.

## Provision an administrator

After applying migrations, run `npm run admin:provision` from a trusted operator shell with the intended `DATABASE_URL` and a dedicated `NOVA_ADMIN_EMAIL` and `NOVA_ADMIN_PASSWORD` injected for that process. Use a unique, randomly generated password (12–128 characters); do not put credentials in shell history, command arguments, source files, or logs. Remove the provisioning variables after use. The command only inserts a new account: it never changes the role or password of an existing account, and it does not issue a session. There is no public provisioning endpoint.

Sign in through `/account`. The read-only `GET /api/admin/access` responds with 204 for admins, 401 without a valid session, and 403 for customers. Future privileged operations must call the server-side guard themselves; client UI visibility or a prior access probe does not authorize a mutation.

## Quality gates

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run prisma:validate
```

The exact verified dependency set is recorded in `package.json` and `package-lock.json`: Next.js 16.5.3, React 19.3.1, Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9, Prisma/PG adapter 7.10.1, PostgreSQL driver 8.23.1, Zod 4.6.7, TypeScript 6.0.3, ESLint 9.39.5, and Vitest 5.1.2.

## Project records

- [Product and architecture design](docs/superpowers/specs/2026-12-16-immersive-3d-shop-design.md)
- [Milestone 1 implementation plan](docs/superpowers/plans/2026-12-17-milestone-1-foundation.md)
- [Milestone 2 implementation plan](docs/superpowers/plans/2026-12-18-milestone-2-catalog.md)
- [Milestone 3 cart-foundation plan](docs/superpowers/plans/2026-12-19-milestone-3-cart-foundation.md)
- [Milestone 3 transactional-checkout plan](docs/superpowers/plans/2026-12-20-milestone-3-checkout-backend.md)
- [Milestone 3 checkout-experience plan](docs/superpowers/plans/2026-12-21-milestone-3-checkout-ui.md)
- [Milestone 3 receipt/reliability plan](docs/superpowers/plans/2026-12-22-milestone-3-receipts-rate-limit.md)
- [Milestone 4 authentication-foundation plan](docs/superpowers/plans/2026-12-23-milestone-4-auth-foundation.md)
- [Evidence-based roadmap](docs/ROADMAP.md)
- [Asset attribution ledger](docs/ASSET_ATTRIBUTION.md)

## Repository policy

- Never commit secrets or production credentials.
- Do not add assets without a clear license and an attribution-ledger entry.
- Do not mark roadmap milestones complete without their listed verification evidence.
- Record exact checks and honest limitations in the roadmap progress log.
