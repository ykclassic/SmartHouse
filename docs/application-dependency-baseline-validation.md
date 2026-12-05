# Application Dependency Baseline Validation

**Repository:** `ykclassic/SmartHouse`  
**Branch:** `chore/application-dependency-baseline`  
**Validation commit:** `c1147baf382f97f12ab0151a2a1c068a2f649f33`  
**GitHub Actions run:** https://github.com/ykclassic/SmartHouse/actions/runs/47498301082  
**Date:** 2026-12-05  
**Status:** Candidate dependency graph validated; application build and integration acceptance remain open.

## 1. Executive result

The expanded dependency candidate resolved with npm strict peer-dependency checks, installed from its generated lockfile, passed `npm ls --all` without unmet required dependencies, and passed a TypeScript compatibility smoke test covering the framework, 3D renderer, Neon drivers, Realtime SDK, Drizzle adapter, and Zod.

No `--force`, `--legacy-peer-deps`, peer overrides, or dependency-resolution bypasses were used.

This validates the candidate dependency graph. It does **not** mean the application has been scaffolded, that a production build passed, or that database/Realtime behavior has been proven.

## 2. Resolved runtime dependencies

The generated lockfile resolved these exact versions:

| Package | Resolved version | Purpose |
|---|---:|---|
| `next` | 16.5.0 | App Router framework |
| `react`, `react-dom` | 19.3.1 | UI runtime |
| `@react-three/fiber` | 9.8.2 | React renderer for Three.js |
| `@react-three/drei` | 10.7.9 | 3D helpers |
| `three` | 0.187.0 | 3D engine |
| `@neondatabase/serverless` | 1.2.2 | Neon serverless driver |
| `drizzle-orm` | 0.45.4 | ORM |
| `drizzle-kit` | 0.31.11 | Schema/migration tooling |
| `@neon/realtime` | 0.2.2 | Realtime SDK |
| `@neon/realtime-react` | 0.2.0 | React integration |
| `@neon/realtime-drizzle` | 0.2.0 | Drizzle live-query adapter |
| `ws` | 8.23.1 | Node WebSocket implementation |
| `zod` | 4.6.7 | Runtime schema validation |
| `tailwindcss` | 4.3.5 | Styling |
| `@tailwindcss/postcss` | 4.3.5 | Tailwind v4 PostCSS integration |
| `postcss` | 8.5.34 | CSS processing |
| `lucide-react` | 1.88.0 | Icons |

## 3. Resolved development dependencies

| Package | Resolved version | Purpose |
|---|---:|---|
| `typescript` | 5.9.3 | Type checking |
| `@types/node` | 22.20.7 | Node types |
| `@types/react` | 19.3.3 | React types |
| `@types/react-dom` | 19.3.0 | React DOM types |
| `@types/three` | 0.187.0 | Three.js types |
| `@types/ws` | 8.18.2 | WebSocket types |
| `eslint` | 9.39.5 | Lint engine |
| `eslint-config-next` | 16.5.0 | Next.js lint configuration |
| `vitest` | 5.1.2 | Unit test runner |
| `@vitejs/plugin-react` | 6.3.1 | React integration for Vite/Vitest |
| `jsdom` | 27.4.0 | DOM test environment |
| `@testing-library/react` | 16.3.3 | React component test utilities |
| `@testing-library/jest-dom` | 8.0.0 | DOM assertions |
| `@playwright/test` | 1.65.2 | Browser E2E test runner |

The temporary manifest uses compatible semver ranges; the generated lockfile records the exact package graph. The temporary manifest and lockfile are validation artifacts, not yet the repository's application manifest or lockfile.

## 4. Compatibility findings

### Framework and renderer

- Next.js 16.5.0 accepts React 19.3.1 and React DOM 19.3.1.
- React Three Fiber 9.8.2 declares React and React DOM peers `>=19 <19.4`; React 19.3.1 satisfies both.
- Drei 10.7.9 declares Fiber `^9.0.0`, React/React DOM `^19`, and Three `>=0.159`; all selected versions satisfy these ranges.
- The representative TSX smoke test compiled imports for Next metadata, React, Fiber Canvas, Drei OrbitControls, and Three.js.

### Neon, Drizzle, and WebSocket

- `@neon/realtime` 0.2.2 and `@neon/realtime-react` 0.2.0 require Node.js `>=20.19.0`.
- `@neon/realtime-drizzle` 0.2.0 requires `@neon/realtime ^0.2.0` and `drizzle-orm >=0.45.2 <0.46.0`; the resolved versions satisfy these requirements.
- The smoke test compiled the `drizzle-orm/neon-http` and `drizzle-orm/neon-serverless` imports, the Neon `Pool`/HTTP client imports, the Realtime Drizzle adapter import, and the `ws` import.
- This confirms package/type compatibility only. It does not prove a live database connection, rollback behavior, interactive transaction semantics, sealed-query authorization, or Realtime reconnect behavior.

### Node.js and test tooling

- Next.js 16.5.0 requires Node.js `>=20.9.0`.
- Neon Realtime packages require Node.js `>=20.19.0`.
- Vitest 5.1.2 and Vite 8.4.1 require Node.js `>=22.12.0` in the selected graph.
- jsdom 27.4.0 supports Node.js `^20.19.0 || ^22.12.0 || >=24.0.0`.
- The previously inspected local Node.js v22.16.0 satisfies the selected tooling constraints. The GitHub-hosted runner used Node.js v22.23.5.
- Standardize local development and CI on Node.js 22.12 or newer within the Node 22 line; the existing v22.16.0 local runtime is adequate.

### Optional peer dependencies

`npm ls --all` reports unmet **optional** peers for unused platform adapters and platform-specific binaries (for example Expo/React Native integrations and non-host platform binaries). It reports no unmet required dependencies. These optional peers are not required for the selected browser/Node application path.

## 5. Validation performed

| Check | Result | Notes |
|---|---|---|
| npm registry connectivity | Pass | `npm ping` succeeded |
| Package metadata retrieval | Pass | Published manifests and engines captured in artifact |
| Strict peer dependency resolution | Pass | `--strict-peer-deps`; no bypass flags |
| Lockfile generation | Pass | npm lockfile v3; 705 package entries |
| Clean dependency installation | Pass | `npm ci --ignore-scripts` |
| Dependency tree inspection | Pass | `npm ls --all`; no unmet required dependencies |
| TypeScript compatibility smoke test | Pass | Representative imports and JSX compiled |\n| Minimal Next.js production build | Pass | Next 16.5.0 + React 19.3.1 + Tailwind v4 + dynamically loaded client-only R3F/Drei scene compiled and prerendered |\n| React component-test smoke test | Pass | Vitest 5.1.2 + React Testing Library + jsdom 27.4.0; 1 test passed |

Evidence artifact: `application-dependency-baseline` attached to the linked GitHub Actions run. It contains the temporary manifest, lockfile, package metadata, and `npm ls` output. GitHub retains the artifact for 14 days from the run.

## 6. Remaining acceptance gates

These are intentionally not claimed as passed:

1. Run package lifecycle scripts in the real project install. The validation install used `--ignore-scripts` to avoid executing third-party install hooks during the dependency-only check.
2. Create the actual application scaffold and repository `package.json`/lockfile in the implementation phase; add project scripts and configuration rather than copying the temporary probe manifest.
3. Build the actual SmartHouse application scaffold and run its production build; the temporary minimal App Router build is only a compatibility smoke test.
4. Run ESLint and the actual project unit/component test suite. The one-test Vitest smoke test passed, but it is not a substitute for application tests. Install Playwright browser binaries and run browser E2E.
5. Render the 3D scene in a real browser and validate WebGL behavior, resource disposal, and measured frame performance; the Next build smoke test only verifies compilation and prerendering.
6. Exercise Neon Realtime's documented API end-to-end, including server authorization, sealed-query creation/renewal, session isolation, and reconnect behavior.
7. Prove the WebSocket-backed Drizzle transaction strategy against an explicitly authorized test database, including state-plus-event atomicity, rollback, and concurrent writes.
8. Run a security/dependency audit separately. The dependency validation intentionally used `--no-audit`.\n\nThe first Vitest smoke run passed but emitted a Vite native config-loader warning because the temporary config used a `.ts` extension with ESM syntax. The workflow was updated to use `vitest.config.mts`; a follow-up run for that warning-only adjustment is in progress.

## 7. Provisioning boundary

This validation used GitHub-hosted CI and temporary package files only. It did not create or configure Neon, Vercel, identity-provider resources, credentials, secrets, remote databases, migrations, or deployments. No production or staging infrastructure was touched.

**Conclusion:** the candidate application dependency graph is accepted for the next repository-scaffold step, subject to the remaining application build, browser, and live integration gates above. It is not yet a production-ready application baseline.
