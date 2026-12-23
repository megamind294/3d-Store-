# Milestone 4 — Authentication foundation

## Goal

Establish the server-owned customer identity boundary with local email/password accounts and revocable PostgreSQL sessions. This slice must support registration, login, logout, and current-session lookup without yet claiming account-owned order history or administrator authorization.

## Security decisions

- Normalize email addresses before uniqueness checks and never use client-supplied roles.
- Hash passwords with Node.js `scrypt`, a per-password random salt, explicit parameters, and constant-time comparison.
- Issue high-entropy opaque session tokens, store only SHA-256 token hashes, and deliver tokens only in `HttpOnly`, `SameSite=Lax`, path-scoped cookies that are `Secure` in production.
- Keep sessions revocable in PostgreSQL with a bounded seven-day lifetime and reject expired or revoked records.
- Reject cross-site state changes and apply the existing PostgreSQL-shared, HMAC-pseudonymized rate limiter to registration and login.
- Return generic login failures and `Cache-Control: no-store` for all authentication responses.
- Do not bootstrap an administrator through public registration. Safe admin bootstrap and server-side role enforcement remain a later Milestone 4 slice.

## Tasks

### 1. Persistence and domain boundary

- [ ] Add customer/admin roles, users, revocable sessions, and optional order ownership to Prisma.
- [ ] Add a forward-only migration with database constraints and indexes.
- [ ] Implement strict credential parsing, password hashing/verification, opaque token handling, and session lifecycle services.

### 2. HTTP boundary

- [ ] Add same-origin registration, login, and logout routes plus a read-only current-session route.
- [ ] Add secure cookie serialization/parsing and stable validation, conflict, authentication, rate-limit, and availability responses.
- [ ] Ensure registration always creates a customer and no public input can select an admin role.

### 3. Verification and records

- [ ] Add focused unit/API tests for validation, password verification, cookie security, generic failures, CSRF containment, and rate limits.
- [ ] Add isolated PostgreSQL tests for normalized-email uniqueness, hashed credentials/tokens, session lookup, expiry, and revocation across Prisma clients.
- [ ] Run Prisma validation/generation, lint, typecheck, tests, production build, and diff checks.
- [ ] Publish a stacked pull request against Milestone 3 and record remote PostgreSQL/CI evidence before advancing the roadmap.

## Explicitly deferred

- Account-owned order history and associating authenticated checkout with a user.
- Protected account pages and browser authentication UI.
- Safe administrator bootstrap and administrator authorization helpers.
- Product, inventory, and order administration.
