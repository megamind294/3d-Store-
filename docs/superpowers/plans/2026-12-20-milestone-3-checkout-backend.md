# Milestone 3: Transactional simulated checkout plan

## Goal

Add the server-side order boundary for guest simulated checkout. The server must validate cart lines, re-read prices and availability, decrement inventory without allowing negative stock, persist immutable order snapshots, and make retries idempotent. No payment provider or real charge is involved.

## Scope

- Add `Order`, `OrderItem`, and append-only `OrderStatusHistory` persistence.
- Accept a client-generated UUID idempotency key plus product IDs and quantities only.
- Calculate all PLN integer-grosz totals from persisted products.
- Atomically reserve stock in a serializable PostgreSQL transaction with bounded retry handling.
- Return structured inventory conflicts without disclosing exact stock.
- Issue a high-entropy deterministic guest receipt token and persist only its SHA-256 hash.
- Reject cross-site mutation requests and expose controlled validation/conflict/unavailable responses.
- Prove successful checkout, idempotent replay, rollback, and concurrent oversell prevention in PostgreSQL CI.

## Test-first sequence

1. Add failing validation, receipt-token, and route-boundary tests.
2. Add failing PostgreSQL integration tests for server-owned totals, stock decrement, immutable snapshots, idempotent replay, all-or-nothing conflict rollback, and concurrent low-stock orders.
3. Add the Prisma schema and SQL migration with database constraints.
4. Implement the checkout domain and transactional Prisma service.
5. Implement the protected `POST /api/checkout` route.
6. Run Prisma validation/generation, lint, typecheck, all tests, and production build.
7. Update roadmap and operating documentation with verified evidence and the honest remaining Milestone 3 scope.

## Explicitly deferred

- Checkout form and receipt UI.
- Receipt lookup and browser token storage.
- Shared-persistence mutation rate limiting.
- Authentication, account-owned order history, and administration (Milestones 4 and 5).

