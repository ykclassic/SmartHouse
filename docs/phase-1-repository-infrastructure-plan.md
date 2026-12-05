# Phase 1 — Repository and Infrastructure Implementation Plan

**Repository:** `ykclassic/SmartHouse`  
**Phase:** 1 — planning only  
**Status:** Proposed for review  
**Date:** 2026-12-05

## 1. Phase 1 objective

Prepare an implementation-ready repository and infrastructure plan before creating external resources. This phase covers dependency compatibility, the exact repository layout, implementation order, credential inventory, cost exposure, and security boundaries.

**Explicitly out of scope:** creating a Neon project/database, creating or linking a Vercel project, configuring environment variables in either provider, provisioning an identity provider, running remote migrations, or deploying any environment.

The GitHub repository was inspected on 2026-12-05. It was empty (reported size 0; default branch `main`). Therefore there is no existing package manifest, lockfile, application code, CI configuration, or dependency graph to audit. The compatibility review below is a planned stack review, not a verification of installed dependencies.

## 2. Dependency compatibility review

### 2.1 Proposed compatibility lane

| Package / family | Planned selection | Compatibility finding / gate |
|---|---|---|
| `next` | Next.js 15.x App Router | Next 15 App Router requires React 19 as its supported baseline. Pin an exact stable 15.x release during scaffold. |
| `react`, `react-dom` | Same exact React 19 release | Must be aligned exactly; do not mix React versions. |
| `@types/react`, `@types/react-dom` | Matching React 19 type packages | Keep types aligned with installed React major and TypeScript. |
| `@react-three/fiber` | Stable v9 line | R3F v9 is the React 19-compatible line. R3F v8 pairs with React 18 and is not the selected lane. |
| `three`, `@types/three` | Stable version accepted by R3F v9 | Confirm peer dependency range and type compatibility in clean install/build. |
| `@react-three/drei` | Stable release whose peer range accepts Fiber v9 | Verify its declared peer range against selected Fiber/Three versions; do not force peer resolution. |
| `@neondatabase/serverless` | Stable release | Driver/runtime and transaction support must be verified for the selected Vercel runtime. |
| `drizzle-orm`, `drizzle-kit` | Compatible stable releases | Keep ORM and Kit versions compatible; generated migrations are the source of truth. |
| `@neon/realtime`, `@neon/realtime-react` | Stable releases from the Neon Realtime SDK family | Verify current exports, peer dependencies, server/browser entrypoints, and Next.js example before coding. |
| `zod` | Stable release | Use one major consistently; confirm any Drizzle integration only if actually needed. |
| `tailwindcss` | Stable version with matching PostCSS integration | Choose one documented configuration path; avoid mixing v3 and v4 setup instructions. |
| `lucide-react` | Stable release | Standard React dependency; verify React peer range. |
| `typescript` | Stable version supported by Next 15 and selected tooling | Pin exact version and use strict mode. |
| `vitest` | Stable release | Node test environment for domain and service tests; verify React plugin only if component tests require it. |
| `@playwright/test` | Stable release | Browser E2E runner; install browsers in CI explicitly. |
| `eslint`, `eslint-config-next` | Version pair supported by selected Next 15 release | Do not independently upgrade ESLint major without checking Next's config compatibility. |

### 2.2 Important compatibility decisions

1. **Use React 19 with R3F 9.** The official R3F documentation explicitly pairs Fiber v9 with React 19 and Fiber v8 with React 18. Do not select Fiber v8 for this Next 15 App Router plan.
2. **Do not select R3F v10 alpha for the initial build.** The v10 documentation identifies it as alpha/preview and describes WebGPU-related changes. This project only needs the stable WebGL-based 3D scene; v9 is the lower-risk starting point.
3. **Keep all 3D imports behind a client-only boundary.** The 3D Canvas should be dynamically loaded from a Client Component with SSR disabled for the scene module. Keep server-side routes and database code out of the client dependency graph.
4. **Neon Realtime is a compatibility spike, not a blind package install.** Verify package availability, current API, peer dependencies, Next.js example, sealed-query flow, and reconnect semantics before committing to implementation details.
5. **Choose the database driver based on transaction semantics.** Drizzle's Neon HTTP driver is suitable for single-query/short operations, but interactive transaction requirements may require the WebSocket driver. The atomic state-plus-event mutation contract must be demonstrated in the chosen runtime.
6. **Use stable releases and a committed lockfile.** Do not use `latest` tags in committed dependency declarations. Do not bypass peer dependency conflicts with `--force` or `--legacy-peer-deps` to make the installation pass.
7. **Do not put migrations in the build command.** Build and migration execution are separate operations. Generate migration files in development, review them, and apply them explicitly to the intended database.

### 2.3 Compatibility spike acceptance

Before Phase 2 locks the full dependency graph, create a disposable local spike (no external infrastructure) that demonstrates:

- Clean package installation with no peer dependency overrides.
- `next dev` and `next build` succeed with React 19.
- R3F v9 Canvas renders in the browser when loaded through the client-only boundary.
- Drei components used by the scene compile and render.
- TypeScript checks pass with the selected React/Three type packages.
- Drizzle schema compiles against the Neon driver selected for transactional mutations.
- A minimal Neon Realtime sample compiles using documented current APIs. Remote subscription tests wait until a Neon test database is explicitly authorized and provisioned.
- Vitest and Playwright can run from the chosen scripts.

**Hold point:** if Realtime or transaction support cannot be verified, document the blocker and propose alternatives for review. Do not silently substitute another service or weaken the approved architecture.

## 3. Exact repository setup plan

The repository currently has no tracked files. Proposed root layout:

```text
SmartHouse/
├── .github/
│   └── workflows/
│       └── ci.yml
├── docs/
│   ├── engineering-spec.md
│   └── phase-1-repository-infrastructure-plan.md
├── public/
├── src/
│   ├── app/
│   │   ├── (display)/
│   │   │   └── display/
│   │   │       └── page.tsx
│   │   ├── (remote)/
│   │   │   └── remote/
│   │   │       └── page.tsx
│   │   ├── api/
│   │   │   └── health/
│   │   │       └── route.ts
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── display/
│   │   ├── remote/
│   │   ├── house/
│   │   └── ui/
│   ├── features/
│   │   ├── auth/
│   │   ├── house-state/
│   │   ├── presets/
│   │   ├── events/
│   │   └── realtime/
│   ├── server/
│   │   ├── auth/
│   │   ├── actions/
│   │   ├── services/
│   │   └── realtime/
│   ├── db/
│   │   ├── schema/
│   │   ├── migrations/
│   │   ├── client.ts
│   │   └── index.ts
│   ├── domain/
│   │   ├── house/
│   │   ├── events/
│   │   └── presets/
│   ├── lib/
│   │   ├── env/
│   │   ├── validation/
│   │   └── errors/
│   └── types/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env.example
├── .gitignore
├── .npmrc
├── drizzle.config.ts
├── next.config.ts
├── package.json
├── playwright.config.ts
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── vitest.config.ts
└── [one committed package-manager lockfile]
```

The exact Tailwind configuration filenames depend on the selected Tailwind major. The scaffold must choose one major and use its matching setup; the tree above is a target inventory, not a reason to create incompatible configuration files.

### 3.1 Module ownership rules

- `src/domain`: pure deterministic rules; no database, Next.js, or browser imports.
- `src/db`: schema, driver setup, repositories, and migrations only.
- `src/server`: authentication, authorization, application services, Server Actions, and server-only Realtime query definitions.
- `src/features`: feature-level contracts and UI composition; no direct privileged database access.
- `src/components/house`: client-only Three.js/R3F scene components and animation.
- `src/app`: route composition and framework boundary only.
- `tests`: unit, integration, and browser tests separated by execution requirements.

Mark privileged modules with `server-only` where appropriate. Do not import server modules from client components.

### 3.2 Repository setup sequence

1. Confirm `main` as the default branch and protect it with pull-request review and required CI checks when repository settings are reviewed.
2. Add this README and the two project documents (current documentation commit).
3. Create a short-lived feature branch for the application scaffold; do not build directly on `main`.
4. Run the compatibility spike and record exact package versions and results.
5. Scaffold Next.js 15 App Router with TypeScript and the chosen package manager.
6. Add formatting/lint/typecheck/test/build scripts and strict TypeScript settings.
7. Add `.env.example` containing variable names and safe placeholders only; no live values.
8. Add the folder boundaries above and minimal route placeholders.
9. Add Vitest unit-test configuration and Playwright E2E configuration.
10. Add CI for install-from-lockfile, lint, typecheck, unit tests, and production build. Keep browser E2E as a separate job if browser installation increases CI cost.
11. Add Drizzle schema/config only after the database design and driver spike are accepted. Do not apply migrations to a remote database in this phase.
12. Open a pull request, review the dependency graph and CI, and merge only after checks pass.

### 3.3 Initial scripts to target

The eventual `package.json` should expose predictable commands equivalent to:

- `dev` — local Next.js development server.
- `build` — production compilation only; no database mutation.
- `start` — run the production build.
- `lint` — ESLint.
- `typecheck` — `tsc --noEmit`.
- `test` — Vitest.
- `test:watch` — Vitest watch mode.
- `test:e2e` — Playwright.
- `db:generate` — Drizzle Kit migration generation.
- `db:migrate` — explicit migration application to the configured target.
- `db:check` — schema/migration consistency check if supported by the selected Drizzle Kit version.

Never implement `build` as `db:push && next build` or `db:migrate && next build`.

## 4. Credential inventory and security boundaries

No credentials are requested or needed to complete Phase 1 documentation and local compatibility planning.

| Credential / configuration | Needed when | Storage boundary | Review requirement |
|---|---|---|---|
| Neon development connection string | Local database integration | Local untracked `.env.local`; server process only | Dedicated dev DB/branch; least-privilege role |
| Neon preview connection string | Preview integration | Vercel Preview environment only | Separate preview DB/branch; never reuse production |
| Neon production connection string | Production activation only | Vercel Production environment only | Separate explicit authorization and restricted DB role |
| Neon Realtime server signing/secret material, if required by selected SDK flow | Server-side sealing/renewal | Server-only environment variable | Verify exact secret requirement and rotation procedure from current Neon docs |
| Owner identity provider credentials | Authentication implementation | Server-only environment variables | Provider and recovery model must be selected first |
| Session credential signing/hash pepper, if used | Credential lifecycle implementation | Server-only secret store | Cryptographic design review; never expose to browser |
| Vercel/GitHub integration authorization | Project linking/CI integration | Provider-managed integration | Grant minimum repository/project scope |
| Playwright browser binaries | CI E2E | CI runner cache | No production credential required |

### Security boundaries

- Prefix only genuinely public browser configuration with `NEXT_PUBLIC_`; never prefix database URLs, tokens, signing keys, or private credentials.
- The browser must never connect directly with a privileged Neon database credential.
- Do not place bearer credentials in query strings or route paths.
- Store only credential hashes in PostgreSQL; compare using a constant-time-safe approach where applicable.
- Use secure cookie attributes and CSRF protections appropriate to the chosen mutation mechanism.
- Validate and authorize every Server Action/API request. Server Actions are public attack surfaces and must not be treated as trusted because the UI invokes them.
- Rate-limit credential issuance, authentication failures, doorbell/event commands, and other abuse-prone operations.
- Redact secrets and sensitive payload fields from logs and telemetry.
- Restrict CI permissions to read-only by default; grant write permissions only to jobs that demonstrably need them.
- Do not run untrusted fork pull-request code with privileged secrets.
- Rotate and revoke exposed credentials; document an incident procedure before production.

## 5. Cost review before provisioning

No resource pricing can be committed from this planning document. Actual cost depends on account plan, region, compute sizing, database storage/compute usage, transfer, retention, build volume, and current provider terms. Verify the live pricing pages and account quotas immediately before resource creation.

| Component | Likely cost drivers | Planning guardrail |
|---|---|---|
| GitHub repository and CI | Plan limits, Actions minutes, artifact storage | Keep CI lean; run browser E2E only where needed |
| Neon PostgreSQL | Compute, storage, data transfer, branch/retention limits, autosuspend behavior | Start with a development resource only after approval; define budget and usage alerts |
| Neon Realtime | Availability/plan limits, connections, query activity, usage quotas | Confirm entitlement and limits during the SDK spike |
| Vercel | Build/deployment usage, bandwidth, function execution, team/plan features | Preview-first; confirm account plan permits intended team/project workflow |
| Domain/DNS (optional) | Domain registration and renewal | Not required for local or preview acceptance |
| Identity provider (if external) | Monthly active users, authentication methods, enterprise features | Prefer a minimal supported plan; do not choose provider before recovery/security review |

Do not assume a free tier is permanent, production-suitable, or sufficient for Realtime and preview workflows. Record current plan limits and expected monthly usage before provisioning. Establish an explicit monthly spend ceiling and alert threshold.

## 6. Environment plan

| Environment | Purpose | Database | Secrets |
|---|---|---|---|
| Local | Developer iteration | Local/dev Neon branch after approval | Local-only `.env.local` |
| Preview | Pull-request and staging acceptance | Dedicated preview branch/database | Vercel Preview-only values |
| Production | Public live application | Separate production database | Vercel Production-only values; restricted access |

No environment is created during Phase 1. The local app scaffold and dependency spike can be prepared without any cloud account credentials.

## 7. Delivery sequence and gates

### Gate 1 — Dependency compatibility

**Deliverables:** exact package version matrix, clean-install proof, build/typecheck proof, R3F client-boundary proof, Drizzle driver/transaction decision, Neon Realtime API spike notes.

**Pass criteria:** no forced peer-dependency overrides; repeatable lockfile install; local build and typecheck pass; unresolved Neon integration issues are recorded explicitly.

### Gate 2 — Repository foundation

**Deliverables:** agreed folder layout, scripts, strict TypeScript configuration, lint/test/build setup, CI workflow, safe `.env.example`.

**Pass criteria:** clean CI on pull request; no credentials committed; build does not mutate a database.

### Gate 3 — Credential, cost, and environment review

**Deliverables:** selected owner authentication approach, credential inventory, environment separation map, current provider pricing/limits snapshot, monthly budget/alert proposal, rollback and revocation procedure.

**Pass criteria:** owner approves the selected providers, credentials required, security boundaries, and expected costs before any external resource is created.

### Gate 4 — Provisioning authorization

This is a separate decision after Phase 1. No action in this plan implies permission to provision. Obtain explicit approval naming the resource(s) and environment(s) to create.

## 8. Open decisions requiring review

1. **Owner identity provider:** choose the provider and account recovery method. Do not assume session credentials alone establish the owner's identity.
2. **Database transaction driver:** demonstrate atomic state and event writes with the selected Neon/Drizzle driver in the intended Vercel runtime.
3. **Realtime SDK contract:** confirm exact package APIs, sealed-query authorization, renewal, and subscription lifecycle.
4. **Reference performance device:** agree on device, browser, resolution, sustained test duration, and frame-time acceptance percentile for the 60 FPS goal.
5. **Package manager:** use npm unless a reason to choose pnpm is accepted; commit exactly one lockfile.
6. **Provider plan and budget:** verify current Neon/Vercel plan limits, expected usage, and maximum monthly spend before provisioning.

## 9. Phase 1 exit checklist

- [ ] Dependency matrix has exact versions and peer ranges from package metadata.
- [ ] Clean install and Next.js/React/R3F local compatibility checks pass.
- [ ] Neon Realtime API and authorization spike is documented.
- [ ] Drizzle driver and transactional mutation strategy are proven.
- [ ] Repository layout and module boundaries are accepted.
- [ ] CI checks and environment variable policy are reviewed.
- [ ] Owner authentication/recovery approach is selected.
- [ ] Credential inventory and security boundaries are accepted.
- [ ] Current provider plan limits, costs, and monthly budget are recorded.
- [ ] User explicitly approves any move from planning to provisioning.

**Phase 1 completion does not authorize provisioning or deployment.**
