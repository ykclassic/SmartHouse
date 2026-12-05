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
| `next` | Next.js 16.x App Router | Next 15 App Router requires React 19 as its supported baseline. Pin an exact stable 15.x release during scaffold. |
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
5. Scaffold Next.js 16 App Router with TypeScript and the chosen package manager.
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


---

## 10. Compatibility review update — 2026-12-05

This update records current official documentation and package-registry findings gathered after the initial plan was committed. It supersedes earlier assumptions where noted. It does not change the approved engineering specification by itself.

### 10.1 Framework lifecycle finding: Next.js 16 selected for the new build

The official Next.js support policy currently lists Next.js 16 as Active LTS and Next.js 15 as Maintenance LTS. The policy states that security releases for Next.js 15 are scheduled only through **2027-01-31**. This lifecycle comparison was the reason to prefer Next.js 16 for a new repository.

**Decision:** the user explicitly approved changing the application baseline to **Next.js 16.x**, with a compatible React 19.x release, on 2026-12-05. This supersedes the original Next.js 15 selection in the engineering specification. Node.js 20.9+ and TypeScript 5.1+ are required minimums; use a currently supported Node LTS release meeting that floor.

Next.js 16 requires Node.js 20.9 or newer and TypeScript 5.1 or newer. It uses Turbopack by default for development and production builds; do not carry forward Webpack-specific configuration without testing it.

Sources:
- Next.js support policy: https://nextjs.org/support-policy
- Next.js 16 upgrade guide: https://nextjs.org/docs/app/guides/upgrading/version-16
- Next.js 16 release notes: https://nextjs.org/blog/next-16

**Decision record:** Next.js 16 is now the approved baseline. The package resolution spike must still verify exact React/Next peer compatibility and the chosen Node runtime.

### 10.2 React Three Fiber compatibility

The current Fiber v9 package metadata declares React and React DOM peer requirements of `>=19 <19.4`, and Three.js `>=0.156`. This is compatible with a React 19 release within that range, subject to the exact Next.js-selected React version.

Sources:
- Fiber package metadata: https://github.com/pmndrs/react-three-fiber/blob/master/packages/fiber/package.json
- Fiber package listing: https://www.npmjs.com/package/@react-three/fiber

Drei must be selected from a release whose peer dependencies explicitly accept the selected Fiber, React, React DOM, and Three versions. The package is an add-on layer, not a reason to override peer dependency conflicts. Verify the exact published package manifest in the lockfile-generation run.

### 10.3 Neon Realtime package and authorization findings

Neon's current SDK monorepo identifies these separately published packages:

- `@neon/realtime` — backend and browser live-query SDK.
- `@neon/realtime-react` — React provider/hooks.
- `@neon/realtime-drizzle` — Drizzle adapter.

Source: https://github.com/neondatabase/neon-pkgs

The initial dependency list omitted the Drizzle adapter. Add it to the candidate package set if the implementation uses the Drizzle-backed query definition path. The SDK spike must test the exact installed versions and API exports; package names alone do not establish API compatibility.

The current Neon Realtime guidance confirms that sealed queries are bearer tokens, must be sent over HTTPS, and must not be put in URLs, logs, or persistent browser storage. Query renewal must preserve the same SQL and parameter values. In a Next.js application, the current guidance recommends renewing from a Route Handler rather than a Server Action because Server Actions execute one at a time.

Sources:
- Neon SDK monorepo: https://github.com/neondatabase/neon-pkgs
- Neon Realtime collection guidance: https://tanstack.com/db/latest/docs/collections/neon-realtime-collection
- Neon Realtime implementation guidance: https://skillsdocs.com/neondatabase/agent-skills/neon-realtime

### 10.4 Neon + Drizzle transaction driver decision

Drizzle's official Neon guide distinguishes the drivers:

- Neon HTTP is faster for single, non-interactive queries/transactions.
- The WebSocket-based Neon serverless driver supports session and interactive transaction use cases.
- In Node.js, WebSocket setup may require the `ws` and `bufferutil` packages and explicit WebSocket configuration.

Source: https://orm.drizzle.team/docs/connect-neon

**Recommendation:** use Neon HTTP only for operations that do not require a multi-statement interactive transaction. For the approved atomic state-plus-event write, prove the transaction behavior with the WebSocket-based driver in the intended Vercel runtime, including cold starts, connection lifecycle, rollback, and concurrent writes. Do not assume that an HTTP batch or Promise.all is equivalent to a database transaction.

### 10.5 Candidate dependency baseline — not yet pinned

| Package | Candidate major / lane | Status |
|---|---|---|
| `next` | 16.x | Recommended pending user approval |
| `react`, `react-dom` | React 19.x, same exact version, within Fiber peer range | Required |
| `@react-three/fiber` | 9.x | Peer range verified at package metadata level |
| `@react-three/drei` | Stable release compatible with Fiber 9 / React 19 | Exact manifest verification required |
| `three` | Stable release meeting Fiber and Drei peer ranges | Exact manifest verification required |
| `@neondatabase/serverless` | Stable release | Driver runtime test required |
| `drizzle-orm`, `drizzle-kit` | Compatible stable pair | Migration and transaction tests required |
| `@neon/realtime` | Stable SDK release | API spike required |
| `@neon/realtime-react` | Stable React integration release | API spike required |
| `@neon/realtime-drizzle` | Stable Drizzle adapter release | Add to candidate stack; API spike required |
| `zod` | Stable release | Pin after app/API schema design |
| Tailwind CSS | Choose one stable major and matching integration | Do not mix v3/v4 setup |
| Vitest / Playwright | Stable compatible releases | CI install/run test required |

Do not publish exact patch pins based only on a web page's current tag: the actual reproducible dependency graph must come from a clean package-manager resolution, package manifests, peer-dependency inspection, and committed lockfile. That command-line verification has not yet been completed.

### 10.6 Updated Phase 1 status

- [x] Repository existence and empty initial state verified.
- [x] Initial architecture and repository plan committed.
- [x] Next.js support lifecycle risk identified.
- [x] Neon Realtime adapter package identified.
- [x] Neon sealed-query token handling and renewal constraints identified.
- [x] Drizzle Neon HTTP vs WebSocket transaction distinction verified.
- [x] User approved Next.js 16 as the application baseline (2026-12-05).
- [ ] Clean install and exact peer-dependency verification.
- [ ] Local Next.js/React/R3F build and browser-render spike.
- [ ] Drizzle transaction rollback/concurrency spike (requires a database; no external DB may be created until separately authorized).
- [ ] Neon Realtime API compile-only spike and later authorized integration test.
- [ ] Exact lockfile and CI run.

**Current hold:** Next.js 16 is approved. Proceed with local-only package resolution and compatibility checks; do not create cloud resources, request credentials, configure secrets, run remote migrations, or deploy. Exact dependency pins remain provisional until a reproducible lockfile and checks are available.


### 10.7 Local package-resolution attempt — 2026-12-05

The local environment reports Node.js **v22.16.0** and npm **10.9.2**, satisfying the documented Next.js 16 minimum runtime versions (Node.js 20.9+ and TypeScript 5.1+ is a project dependency requirement still to be installed).

A package-registry metadata check was attempted with npm for the Next.js 16 release line and the React Three Fiber/Drei peer-dependency manifests. The command timed out before npm returned registry metadata. Consequently:

- No exact package versions or peer-dependency ranges are claimed from this attempt.
- No package manifest or lockfile was created or committed.
- No clean install, TypeScript check, production build, browser-render test, or Neon SDK compile test has passed.
- The failure is an environment/network limitation at package-registry access; it is not evidence of a dependency incompatibility.

**Next local-only step:** retry registry access from an environment with npm registry connectivity, resolve the complete dependency graph without peer overrides, inspect the resolved manifests, and generate exactly one lockfile. Then run install-from-lockfile, typecheck, lint, unit tests, and production build. The Drizzle transaction proof still requires a database and remains blocked until a separately authorized database is available; do not create one during this phase.

### 10.8 Updated status after Next.js 16 approval

- [x] Next.js 16 approved as the application baseline.
- [x] Documentation updated to reflect Next.js 16 and compatible React 19.
- [x] Local Node.js/npm runtime versions inspected.
- [ ] npm registry metadata resolution and exact dependency graph.
- [ ] Lockfile generation and clean install.
- [ ] Next.js/React/R3F typecheck, build, and browser-render compatibility checks.
- [ ] Neon Realtime compile/API spike.
- [ ] Drizzle transaction integration proof (requires separately authorized database access).

No external infrastructure has been created, and no credentials have been requested or configured.


### 10.9 Public package metadata cross-check — 2026-12-05

Because direct npm registry access from the local shell failed with DNS error `EAI_AGAIN`, public npm package pages and upstream package manifests were cross-checked separately. This is a documentation-level metadata review only; it is not a successful local dependency resolution.

Observed package-page versions at review time:

| Package | Public package page version | Interpretation |
|---|---:|---|
| `next` | 16.5.0 | Candidate current stable release; exact local install still unverified |
| `react` | 19.3.1 | Candidate current stable release; exact local install still unverified |
| `@react-three/fiber` | 9.8.2 | Candidate current stable release; published peer manifest not confirmed in this environment |
| `@react-three/drei` | 10.7.9 | Candidate current stable release; published peer manifest not confirmed in this environment |

Sources:
- https://www.npmjs.com/package/next
- https://www.npmjs.com/package/react
- https://www.npmjs.com/package/@react-three/fiber
- https://www.npmjs.com/package/@react-three/drei

**Important React/Fiber compatibility caution:** the upstream Fiber repository's currently visible package manifest identifies itself as 9.7.0 and declares `react` and `react-dom` peer ranges `>=19 <19.3`, while the npm package page reports Fiber 9.8.2 and React 19.3.1. The repository manifest is not the manifest for the published 9.8.2 tarball, so it cannot establish that 9.8.2 rejects React 19.3.1. It does, however, demonstrate why package-page version numbers alone are insufficient. The published 9.8.2 manifest must be checked directly during successful npm resolution. Do not use `--force`, `--legacy-peer-deps`, or overrides to suppress a real peer conflict.

Upstream manifest reviewed:
- https://raw.githubusercontent.com/pmndrs/react-three-fiber/master/packages/fiber/package.json

The upstream Drei manifest currently specifies peer ranges `@react-three/fiber: ^9.0.0`, `react: ^19`, `react-dom: ^19`, and `three: >=0.159`; however, that repository manifest is not proof of the exact published 10.7.9 artifact. Confirm the published artifact before pinning:
- https://raw.githubusercontent.com/pmndrs/drei/master/package.json

Next.js 16's published package manifest currently declares React and React DOM peer support for `^18.2.0` or `^19.0.0` and Node.js engine minimum `>=20.9.0`. That makes React 19.3.1 appear acceptable to Next.js itself, but does not settle Fiber compatibility:
- https://github.com/vercel/next.js/blob/canary/packages/next/package.json

**Revised compatibility gate:** do not finalize the React/Fiber pair until the exact published manifests for the selected Fiber and Drei versions have been inspected and npm resolves the complete graph without peer overrides. A conservative React 19.2.x candidate may be tested if the published Fiber artifact still excludes React 19.3.x, but no version choice is approved by this note.

### 10.10 Compatibility review status correction

- [x] Current public package-page versions recorded as candidates.
- [x] Upstream Fiber and Drei peer-dependency declarations reviewed.
- [x] Potential React 19.3.x / Fiber peer-range mismatch flagged for artifact-level verification.
- [ ] Published tarball metadata confirmed for exact Fiber/Drei candidates.
- [ ] npm registry reachable from the local build environment.
- [ ] Full dependency graph resolves without peer overrides.
- [ ] Lockfile, clean install, typecheck, lint, unit tests, and production build pass.

The application scaffold and lockfile remain intentionally uncreated. This avoids committing a dependency graph whose key 3D renderer peer compatibility has not been established.
