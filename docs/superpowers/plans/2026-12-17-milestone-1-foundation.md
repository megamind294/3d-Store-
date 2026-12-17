# Milestone 1 Foundation and First 3D Scene Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a tested, responsive Next.js storefront shell with a dynamically loaded procedural 3D technology showroom and a fully usable conventional fallback.

**Architecture:** Next.js App Router renders the semantic storefront shell and fallback catalog. A client-only scene boundary loads React Three Fiber/Drei only when WebGL is available and the user chooses 3D mode; pure capability and preference helpers keep fallback decisions testable without WebGL. The scene uses original procedural geometry only and exposes keyboard/touch camera controls plus semantic product controls outside the canvas.

**Tech Stack:** Node.js 24, Next.js 16.5.3, React/React DOM 19.3.1, TypeScript 6.0.3, Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9, Vitest 5.1.2, Testing Library, ESLint 9.39.5.

**Spec:** `docs/superpowers/specs/2026-12-16-immersive-3d-shop-design.md`

## Global Constraints

- No PostgreSQL/Prisma, checkout, authentication, or administration in milestone 1.
- No external visual assets; the showroom uses original procedural geometry and system fonts.
- 3D is progressive enhancement: the conventional catalog remains the default semantic path and survives missing WebGL.
- Respect `prefers-reduced-motion`; never force camera animation.
- Never commit secrets, generated build output, or local environment files.
- Exact dependency versions are locked in `package-lock.json`.

## Review Focus

- WebGL absent or context creation throws: show the conventional catalog and a useful status message without crashing.
- Reduced-motion preference: keep the list usable and disable automatic scene motion.
- Keyboard-only interaction: switch modes, reach product controls, and operate camera help without entering a trap.
- Small viewport/touch input: preserve readable controls and a direct list-mode escape.
- Scene import/loading failure: preserve the fallback catalog and mode switch.

---

### Task 1: Reproducible Next.js foundation

**Files:**
- Create: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `next-env.d.ts`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.github/workflows/ci.yml`
- Create: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`
- Test: `tests/storefront.test.tsx`, `tests/setup.ts`

**Interfaces:**
- Produces: runnable App Router application and `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` quality gates.

- [x] Write a failing storefront test asserting the page heading, simulated-checkout notice, and conventional product-list control.
- [x] Run `npm test -- tests/storefront.test.tsx` and confirm failure before the page exists.
- [x] Implement the minimal responsive application shell and scripts/configuration.
- [x] Run the focused test, then lint, typecheck, full tests, and production build.
- [x] Commit foundation files with `feat: initialize immersive shop foundation`.

### Task 2: Capability and preference boundary

**Files:**
- Create: `lib/experience.ts`
- Create: `components/experience/ExperienceSwitcher.tsx`
- Test: `tests/experience.test.tsx`

**Interfaces:**
- Produces: `detectWebGL(): boolean`, `prefersReducedMotion(): boolean`, and an accessible 3D/list mode switch that reports why fallback mode is active.

- [x] Write failing tests for unavailable WebGL, thrown context creation, reduced motion, user mode switching, and fallback status text.
- [x] Run the focused test and confirm the missing interface is the failure reason.
- [x] Implement pure detection helpers and the minimal accessible switcher.
- [x] Run focused and full quality gates.
- [x] Commit with `feat: add resilient experience selection`.

### Task 3: Procedural showroom and semantic product controls

**Files:**
- Create: `components/scene/ShopScene.tsx`, `components/scene/Showroom.tsx`, `components/scene/CameraRig.tsx`
- Create: `components/shop/ProductFallback.tsx`, `components/shop/products.ts`
- Modify: `components/experience/ExperienceSwitcher.tsx`, `app/page.tsx`, `app/globals.css`
- Test: `tests/showroom.test.tsx`

**Interfaces:**
- Consumes: experience switcher from Task 2.
- Produces: dynamically imported canvas, original fixture geometry, bounded camera navigation, keyboard help, and semantic product buttons synchronized by stable product IDs.

- [x] Write failing tests that list every seeded product semantically, expose keyboard controls, select a product without canvas interaction, and preserve list mode on scene-load failure.
- [x] Run the focused test and confirm failure for missing showroom/fallback components.
- [x] Implement the procedural scene, constrained controls, semantic product cards, and responsive styling.
- [x] Run focused and full quality gates.
- [x] Commit with `feat: add procedural 3d showroom`.

### Task 4: Delivery evidence and CI

**Files:**
- Modify: `README.md`, `docs/ROADMAP.md`, `docs/ASSET_ATTRIBUTION.md`
- Verify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: completed milestone 1 application and verification output.
- Produces: reproducible run instructions, recorded dependency/version decision, truthful verification record, and next milestone handoff.

- [x] Run `npm ci`, lint, typecheck, unit/component tests, and production build from the completed tree.
- [x] Update documentation with only observed results; mark milestone 1 `Review` until GitHub CI confirms the pushed commit.
- [ ] Push the reviewed commit(s), inspect GitHub CI and repository status, then mark `Complete` only if remote evidence satisfies the exit criteria.
- [ ] Commit documentation with `docs: record milestone 1 delivery evidence`.
