# Phase 2 — Application scaffold, database and backend foundation

## Delivered

- Strict TypeScript Next.js 16 / React 19 App Router scaffold, Tailwind CSS 4, lint/typecheck/test/build scripts and Playwright configuration.
- Launcher, display, remote and health endpoints. Disconnected/unconfigured states are explicit; no fake persistence is presented.
- Drizzle schema for sessions, members, role-scoped credentials and idempotent events, including timezone-aware timestamps and database constraints.
- Provider-neutral verified-principal contract. Authentication fails closed until an identity provider is selected.
- Transactional session creation, role authorization, optimistic state mutation, front-door interlock, atomic presets and doorbell deduplication services.
- Zod contracts and stable structured application errors.

## Data representation

Living-room brightness is stored as integer thousandths to avoid floating-point drift; application contracts use the documented 0.2–2.5 range. AC temperature is integer Celsius. State versions are non-negative. Event idempotency is scoped to session and key.

## Remaining gates

Select and implement the owner identity provider before exposing protected routes. Complete credential issuance, hashing, expiry, reauthentication and revocation before sharing controller/display access. Validate Neon Realtime sealed-query authorization and reconnect behavior in a separate SDK spike. Run migration, rollback, concurrency and security integration tests against isolated PostgreSQL in CI. Complete actual 3D geometry, remote controls, audio and end-to-end synchronization in later milestones.

No external database, cloud project, credentials or deployment is created by this scaffold. Do not apply migrations to remote databases.
