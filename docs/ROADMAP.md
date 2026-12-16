# Immersive 3D Shop Roadmap

Status values: `Planned`, `In progress`, `Blocked`, `Review`, `Complete`.

The roadmap advances only from repository evidence and verification. A new automation run or calendar day does not change milestone status.

| Milestone | Status | Exit evidence |
| --- | --- | --- |
| 0. Product design and architecture | In progress | Approved design, staged roadmap, asset ledger, repository conventions recorded. |
| 1. Runnable foundation and first 3D scene | Planned | Clean install/build; CI; responsive shell; navigable procedural showroom; WebGL and reduced-motion fallback. |
| 2. Persisted catalog/API and product inspection | Planned | PostgreSQL/Prisma migration and seed; validated catalog services; search/filter; shared product inspection; scene markers use persisted product IDs. |
| 3. Cart and inventory-aware simulated checkout | Planned | Persistent cart; server repricing; idempotent guest checkout; transactional stock decrement; conflict/concurrency tests; secure receipt token; explicit no-payment messaging. |
| 4. Customer/admin authentication and authorization | Planned | Email/password registration/login/logout; secure revocable sessions; account-owned history; server-verified admin role; shared-persistence rate limits; safe admin bootstrap; authorization tests. |
| 5. Product, inventory, and order administration | Planned | Repository-managed media; validated product lifecycle; append-only inventory/admin audit; protected order workflow; transactional cancellation restock; focused integration/E2E tests. |
| 6. Polish, accessibility, performance, and delivery | Planned | WCAG 2.2 AA verification; mobile/touch/keyboard/reduced-motion and runtime WebGL-failure fallback; asset audit; measured budgets; deployment/runbook docs; full clean verification. |

## Milestone 0 checklist

- [x] Repository identity and write permission verified for `megamind294/3d-Store-`.
- [x] Repository confirmed empty before initialization.
- [x] Product intent, non-goals, architecture, trust boundaries, and test strategy documented.
- [x] Six implementation stages and evidence-based exit criteria documented.
- [x] Asset attribution ledger created.
- [ ] Design reviewed and approved before implementation planning.

## Next milestone after design approval

Create the detailed implementation plan for milestone 1. Before installing dependencies, verify current compatible stable versions from official Next.js, React, React Three Fiber/Drei, Three.js, Node.js, TypeScript, and testing documentation. Commit the lockfile and record exact versions. Do not add Prisma/PostgreSQL until milestone 2 unless a minimal health-check boundary is needed by the approved plan.

## Progress log

### 2026-12-16 — Milestone 0 started

- Verified the exact public repository exists with admin/push permission.
- Confirmed there were no branches, commits, pull requests, or CI runs.
- Local HTTPS cloning was unavailable because the execution environment reported a self-signed certificate chain; GitHub connector access remained available for repository initialization.
- Selected a single Next.js full-stack application with isolated 3D and domain-service boundaries.
- Recorded the security model, accessibility fallback, asset policy, test strategy, and staged roadmap.
- Resolved builder-review decisions: guest checkout before authentication, PLN-only integer money, immediate stock decrement and cancellation restock, idempotency, local email/password authentication, repository-managed media, append-only audit history, and WCAG 2.2 AA acceptance.
