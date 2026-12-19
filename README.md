# Smart House 3D Agent

A browser-based simulated smart house with a procedural 3D dollhouse display and a separate mobile remote controller.

> **Status:** The authorized session foundation, playable 3D house scene, and mobile remote are implemented on the development branch. Neon Realtime is enabled on the isolated PostgreSQL 18 development project and configured for the feature-branch Preview only. Live cross-device acceptance and a fresh Vercel deployment of the latest commit are still pending. This is not a production release.

## Documentation

- [Approved Engineering Specification](docs/engineering-spec.md)
- [Phase 1 — Repository and Infrastructure Plan](docs/phase-1-repository-infrastructure-plan.md)
- [Dependency Baseline Validation](docs/application-dependency-baseline-validation.md)
- [Phase 2 Implementation](docs/phase-2-implementation.md)
- [Phase 3 Implementation](docs/phase-3-implementation.md)
- [Phase 4 — 3D House Engine](docs/phase-4-3d-house.md)
- [Owner Workspace and 3D Dashboard](docs/house-dashboard-implementation.md)
- [Release-Candidate Integration and Acceptance](docs/release-candidate-integration.md)

## Application surfaces

- `/` — SmartHouse welcome and launcher.
- `/owner` — verified owner workspace with persisted house state, procedural 3D scene, house controls, presets, and role-scoped controller/display credential management.
- `/display` — authorized read-only 3D house display with live state and event subscriptions, animated doors, garage, fan and curtains, room lighting, and optional doorbell sound.
- `/remote` — mobile-first controller for exterior security, room lighting, brightness, fan, AC temperature, curtains, day/night mode, doorbell, and scene presets.
- `/auth/sign-up` — testing-only email/password account creation.
- `/auth/sign-in` — owner sign-in.
- `/auth/verify-email` — verify the email address for a newly registered account.
- `/auth/forgot-password` — request a password reset OTP.
- `/auth/reset-password` — enter the OTP and create a password.
- `/api/health` — process health endpoint; does not imply database connectivity.

## Stack

Next.js 16 App Router, React 19, TypeScript strict mode, Tailwind CSS 4, Drizzle ORM, PostgreSQL, Zod, Neon Auth, Neon Realtime, React Three Fiber, Drei, Vitest, and Playwright.

## Local development

1. Use Node.js 22.12 or newer and PostgreSQL 16 or newer.
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to a disposable local PostgreSQL database.
3. Set `NEON_AUTH_BASE_URL` to the database-scoped Neon Auth URL ending in `/<database>/auth`; generate a unique `NEON_AUTH_COOKIE_SECRET` with at least 32 characters.
4. Install exact dependencies with `npm ci` using the committed `package-lock.json`.
5. Generate and review schema changes with `npm run db:generate`. For the current disposable local PostgreSQL baseline, apply `drizzle/0000_easy_wolverine.sql` with `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0000_easy_wolverine.sql`.
6. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e`.

## Owner authentication and account setup

Neon Auth is the selected owner identity provider. Owner routes are protected by Neon Auth session middleware and server-side session checks. The same-origin auth API proxy permits only the validated email/password sign-up endpoint for this testing environment; other registration methods are rejected. Registration requires a name, valid email, and 12–128 character password.

### Testing onboarding

Each testing user can register an account, verify the email using the Email OTP `email-verification` flow, and sign in. After a verified session is established, the application atomically creates the user's first house and active owner membership. Repeated or concurrent onboarding requests reuse the same house. The owner principal is derived from the verified Neon Auth user ID and issuer, never from client-supplied identity fields.

The application does not create a house or owner membership for an unverified identity. Database membership remains authoritative for all house access. Controller and display access remain separate, role-scoped bearer credentials. Passwords and OTPs are handled by Neon Auth and are not persisted by SmartHouse.

The owner page provides one-tap access issuance and credential exchange for the current browser. A second device can receive a separately issued, revocable controller or read-only display credential. Sealed Realtime query capabilities and the Realtime signing secret are never placed in browser storage or URLs.

### Production onboarding

Public self-registration is a temporary testing mechanism, not the production account model. Production onboarding, identity proofing, house creation/claiming, invitations, and account recovery will be designed and reviewed separately before production use. Do not treat the testing sign-up page as production-ready onboarding.

Never expose Neon Auth cookie secrets or database credentials to browser code.

## Development infrastructure status

- Dedicated Neon development project: `SmartHouse-Development-PG18` (PostgreSQL 18).
- Database branch: `development`, PostgreSQL 18, Frankfurt region. The separate production branch is PostgreSQL 16.
- Initial application migration is applied; the four application tables have been verified.
- Isolated Vercel Preview and Production projects are linked to this repository. Dedicated Neon development and production projects exist; their database and authentication environments are separate.
- Neon Realtime is enabled only on the isolated PostgreSQL 18 development branch. The feature-branch Preview has branch-scoped `NEON_REALTIME_URL` and sensitive `NEON_REALTIME_SECRET` variables; permitted origins are restricted to the feature-branch Preview alias and the currently verified Preview deployment. The production project remains Realtime-disabled and unchanged. Live SDK, cross-device synchronization, reconnect, revocation, and browser acceptance are not yet complete.
- Production application-level database connectivity and the full owner authentication lifecycle have not been accepted. Production schema, Realtime, environment, and deployment changes remain out of scope for this development delivery.
- Vercel Hobby does not provide all controls needed to prevent Git-triggered Production deployments. Feature-branch deployments observed so far use Preview targets; verify the deployment target before any production release.

## Security and release boundaries

Physical IoT hardware, MQTT, cameras, sensors, voice assistants, and autonomous AI control remain out of scope. SmartHouse is a simulated home experience and does not control physical devices. The Phase 3 implementation and acceptance work target the development branch only. Existing Production database/auth configuration remains separately scoped to the Production Vercel target; Production Realtime is disabled and was not modified by Phase 3.
