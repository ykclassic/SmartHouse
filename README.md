# SmartHouse 3D Agent

A browser-based simulated smart house with an authenticated owner dashboard, persisted house controls, a 3D display and a remote-control surface.

> **Status:** Public email/password registration and verified-owner house provisioning are enabled in Production. The database-backed dashboard and 3D house experience are under review in [PR #7](https://github.com/ykclassic/SmartHouse/pull/7); they have not been merged or released to Production.

## Documentation

- [Approved Engineering Specification](docs/engineering-spec.md)
- [House Dashboard and 3D Display Implementation](docs/house-dashboard-implementation.md)
- [Production Public Registration](docs/production-public-registration.md)
- [Phase 1 — Repository and Infrastructure Plan](docs/phase-1-repository-infrastructure-plan.md)
- [Dependency Baseline Validation](docs/application-dependency-baseline-validation.md)
- [Phase 2 Implementation](docs/phase-2-implementation.md)

## Application surfaces

- `/` — application launcher.
- `/owner` — verified-owner dashboard with persisted house state and 3D view.
- `/display` — verified-owner, read-only 3D house view.
- `/remote` — verified-owner house controller.
- `/auth/sign-up` — public email/password account registration when the deployment registration gate is enabled.
- `/auth/sign-in` — owner sign-in.
- `/auth/verify-email` — verify the email address for a newly registered account.
- `/auth/forgot-password` — request a password reset OTP.
- `/auth/reset-password` — enter the OTP and create a password.
- `/api/owner/house` — authenticated house read, state update and preset API.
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

Neon Auth is the owner identity provider. The owner dashboard and house API require a valid Neon Auth session and an email-verified identity. Production self-registration is enabled only when `PUBLIC_SIGN_UP_ENABLED=true` is explicitly set in the Vercel Production environment. Only email/password registration is accepted. Registration requires a name, valid email address and a 12–128 character password.

### Onboarding

A user registers, verifies their email using the Email OTP `email-verification` flow, and establishes an authenticated session. On the first verified owner access, the application atomically creates the user's first house and active owner membership. Repeated or concurrent onboarding requests reuse the same house. The owner principal is derived from the verified Neon Auth user ID and issuer, never from client-supplied identity fields.

The application does not create a house or owner membership for an unverified identity. Database membership remains authoritative for house access. Passwords and OTPs are handled by Neon Auth and are not persisted by SmartHouse.

### Current controller/display authorization boundary

The current owner dashboard, read-only display page and remote-control page use the same verified owner session. Separate controller/display bearer-credential issuance and role-specific device onboarding are not yet integrated into these user interfaces. Do not treat the current remote page as a separately provisioned controller device.

Never expose Neon Auth cookie secrets or database credentials to browser code.

## Infrastructure and release status

- Dedicated Neon development project: `SmartHouse-Development`, PostgreSQL 16, Frankfurt region.
- Production database: dedicated `smarthouse_prod` database on the SmartHouse production Neon branch.
- Production Neon Auth is configured for email/password registration with email verification required.
- Vercel Production has the explicit `PUBLIC_SIGN_UP_ENABLED=true` gate. Production secrets are configured in Vercel and must not be copied into source control or browser code.
- Production application tables and owner relationships were verified read-only. The standard Drizzle migration ledger was not found during the audit; migration history therefore remains unconfirmed.
- No production database migration is part of PR #7.
- PR #7 is deployed only to Vercel Preview targets while under review. Do not merge or promote it without passing CI and reviewing the authenticated Preview flow.
- Vercel Hobby does not provide all controls needed to prevent Git-triggered Production deployments. Confirm deployment target metadata before treating a build as a Production release.

## Security and release boundaries

Physical IoT hardware, MQTT, cameras, sensors, voice assistants and autonomous AI control remain out of scope for the initial simulation. House mutations use server-derived owner identity, active membership authorization, strict input validation, database transactions and optimistic state-version checks. The 3D view is a simulation; it does not control physical devices.
