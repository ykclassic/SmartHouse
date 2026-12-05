# Smart House 3D Agent

A browser-based simulated smart house with a real-time 3D display and a separate remote-control interface.

> **Status:** Phase 2 application/backend scaffold under review. Owner authentication is integrated; initial account setup and staging validation are in progress.

## Documentation

- [Approved Engineering Specification](docs/engineering-spec.md)
- [Phase 1 — Repository and Infrastructure Plan](docs/phase-1-repository-infrastructure-plan.md)
- [Dependency Baseline Validation](docs/application-dependency-baseline-validation.md)
- [Phase 2 Implementation](docs/phase-2-implementation.md)

## Application surfaces

- `/` — application launcher.
- `/display` — read-only display entry point; waits for an authorized display session.
- `/remote` — controller entry point; waits for configured authentication.
- `/auth/sign-in` — owner sign-in.
- `/auth/verify-email` — verification-code flow for a pre-provisioned owner identity.
- `/auth/forgot-password` — request a password setup/reset link.
- `/auth/reset-password` — choose a password from the emailed, time-limited link.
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

Neon Auth is the selected owner identity provider. Owner routes are protected by Neon Auth session middleware and server-side session checks. The same-origin auth API proxy explicitly blocks sign-up requests; there is no public registration form or public owner-bootstrap endpoint.

The initial owner identity is provisioned through the approved Neon Auth administration process. The owner verifies control of the provisioned email using a one-time code, then requests a password setup link and chooses their own password. Password reset links are time-limited; the development branch is configured to revoke existing sessions after a successful reset. The auth proxy enforces a 12–128 character password policy for reset and change requests. Passwords are submitted directly to Neon Auth and are not stored by the application.

A verified Neon Auth identity does **not** automatically receive a house-owner role. The application database membership record remains authoritative. Controller and display access remain separate, role-scoped bearer credentials. Never expose Neon Auth cookie secrets or database credentials to browser code.

## Development infrastructure status

- Dedicated Neon development project: `SmartHouse-Development`.
- Database branch: `development`, PostgreSQL 16, Frankfurt region.
- Initial application migration is applied; the four application tables have been verified.
- An isolated Vercel Preview project is linked to this repository. Preview environment variables are branch-scoped; no Production environment variables were created.
- The Preview deployment is not a substitute for authenticated sign-in and database integration acceptance.
- Vercel Hobby does not provide all controls needed to prevent Git-triggered Production deployments. The explicit Preview deployment was verified, but complete prevention of future Production deployment triggers is not guaranteed by the current plan.

## Security and release boundaries

Physical IoT hardware, MQTT, cameras, sensors, voice assistants, and autonomous AI control remain out of scope for the initial release. Production database configuration, Production secrets, and Production deployment remain unchanged and require separate authorization.
