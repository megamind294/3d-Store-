# Milestone 3: Guest receipt recovery and shared rate limits

## Goal

Close the remaining Milestone 3 security boundary: a browser-held private token can recover only its matching simulated order, and sensitive guest mutations are protected by rate limits shared across application processes through PostgreSQL.

## Scope

- Add atomic fixed-window PostgreSQL rate-limit buckets with expiry cleanup.
- HMAC client identifiers before persistence; never store raw addresses or tokens.
- Rate-limit checkout and guest receipt lookup with stable `429` responses and `Retry-After` headers.
- Add a strict same-origin `POST /api/receipts` token lookup so the token never enters a URL.
- Return immutable order snapshots without returning the private token or exact inventory.
- Add receipt recovery to the browser-held receipt list with loading, unavailable, and success states.
- Verify limit exhaustion, multi-client shared persistence, window recovery, valid lookup, and invalid-token isolation.

## Test-first sequence

1. Add failing rate-limit identity and route-boundary tests.
2. Add failing receipt-query/route tests.
3. Add failing PostgreSQL integration tests using two Prisma clients.
4. Add schema, migration, services, and protected routes.
5. Connect recent browser receipts to recovery UI and add component coverage.
6. Run all local gates, publish a stacked pull request, and require green PostgreSQL CI.
7. Mark Milestone 3 complete only after remote evidence satisfies every exit criterion.

## Explicitly deferred

- Registration, login, sessions, account-owned order history, and admin authorization (Milestone 4).
- Product, inventory, and order administration (Milestone 5).

