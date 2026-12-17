# Immersive 3D Shop

A portfolio storefront for **NOVA**, a contemporary technology shop. The first milestone combines an original procedural 3D showroom with a dependable conventional catalog that remains usable when WebGL is unavailable or the customer prefers a list.

> This is a demonstration project. Checkout will be simulated and will never process a payment or charge a customer.

## Milestone 1 experience

- Responsive Next.js storefront shell with an explicit no-payment notice.
- Client-only React Three Fiber showroom with original shelves, display tables, lighting, and six clickable product displays.
- Bounded `W A S D` movement, arrow-key turning, `Esc` reset, and orbit/touch controls.
- Reduced-motion detection without automatic camera animation.
- Semantic product inspection outside the canvas, available by default and after WebGL or scene failure.
- Locked dependencies, pull-request CI, component tests, type checking, linting, and a production-build gate.

The products and prices in this milestone are preview data owned by the client bundle. PostgreSQL, Prisma, the server-owned catalog, search/filtering, cart, inventory-aware simulated checkout, authentication, and administration follow in milestones 2–5.

## Run locally

Requirements: Node.js 24.15 or newer and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. The conventional catalog is the initial experience. If WebGL is available, choose **Explore in 3D**.

## Quality gates

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The exact verified dependency set is recorded in `package.json` and `package-lock.json`: Next.js 16.5.3, React 19.3.1, Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9, TypeScript 6.0.3, ESLint 9.39.5, and Vitest 5.1.2.

## Project records

- [Product and architecture design](docs/superpowers/specs/2026-12-16-immersive-3d-shop-design.md)
- [Milestone 1 implementation plan](docs/superpowers/plans/2026-12-17-milestone-1-foundation.md)
- [Evidence-based roadmap](docs/ROADMAP.md)
- [Asset attribution ledger](docs/ASSET_ATTRIBUTION.md)

## Repository policy

- Never commit secrets or production credentials.
- Do not add assets without a clear license and an attribution-ledger entry.
- Do not mark roadmap milestones complete without their listed verification evidence.
- Record exact checks and honest limitations in the roadmap progress log.
