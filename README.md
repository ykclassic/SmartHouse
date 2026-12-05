# Smart House 3D Agent

A browser-based simulated smart house with a real-time 3D display and a separate remote-control interface.

> **Status:** Phase 2 application scaffold and backend foundation under review.
>
> **Provisioning:** Neon Auth is selected and integrated in code, but no Neon project/Auth branch, secrets, database, Vercel resource, or deployment has been provisioned. Production deployment is not authorized.

## Documentation

- [Approved Engineering Specification](docs/engineering-spec.md)
- [Phase 1 — Repository and Infrastructure Plan](docs/phase-1-repository-infrastructure-plan.md)
- [Dependency Baseline Validation](docs/application-dependency-baseline-validation.md)
- [Phase 2 Implementation](docs/phase-2-implementation.md)

## Application surfaces

- `/` — application launcher.
- `/display` — read-only display entry point; waits for an authorized display session.
- `/remote` — controller entry point; waits for configured authentication.
- `/api/health` — process health endpoint; does not imply database connectivity.

## Stack

Next.js 16 App Router, React 19, TypeScript strict mode, Tailwind CSS 4, Drizzle ORM, PostgreSQL, Zod, Neon Realtime packages, React Three Fiber, Drei, Vitest, and Playwright.

## Local development

1. Use Node.js 22.12 or newer and PostgreSQL 16 or newer.
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to a disposable local PostgreSQL database.
3. Install exact dependencies with `npm ci` using the committed `package-lock.json`.
4. Generate and review schema changes with `npm run db:generate`. For the current disposable local PostgreSQL baseline, apply `drizzle/0000_easy_wolverine.sql` with `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0000_easy_wolverine.sql`. The Drizzle Kit migration runner is configured for the Neon serverless driver and should be used only after the Neon connection path is available.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e`.

## Security boundaries

Neon Auth is the selected owner identity provider. Owner routes are protected by Neon Auth session middleware and server-side session checks. Self-service sign-up is not exposed. Neon Auth user IDs are issuer-scoped application principals; they do not grant house roles automatically. Sensitive credential issuance and revocation require an owner membership check and a Neon Auth session created within the five-minute reauthentication window. Controller and display access remain separate, role-scoped bearer credentials. Display membership is read-only. Never expose Neon Auth cookie secrets or database credentials to browser code.

Physical IoT hardware, MQTT, cameras, sensors, voice assistants, and autonomous AI control remain out of scope for the initial release.

## Deployment

Preview deployment and isolated Neon databases are future steps. No infrastructure is created by local setup. Production deployment requires separate explicit authorization after staging acceptance.
