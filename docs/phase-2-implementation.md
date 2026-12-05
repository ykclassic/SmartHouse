# Phase 2 — Application scaffold, database and backend foundation

## Delivered

- Strict TypeScript Next.js 16 / React 19 App Router scaffold, Tailwind CSS 4, lint/typecheck/test/build scripts and Playwright configuration.
- Launcher, display, remote and health endpoints. Disconnected/unconfigured states are explicit; no fake persistence is presented.
- Drizzle schema for sessions, members, role-scoped credentials and idempotent events, including timezone-aware timestamps and database constraints.
- Provider-neutral authenticated-principal contract. Authentication fails closed until an identity provider is selected.
- Principal identities are namespaced by issuer and subject to prevent equal subject strings from different issuers colliding.
- Transactional session creation, role authorization, optimistic state mutation, front-door interlock, atomic presets and idempotent doorbell event retrieval.
- Owner-authorized credential issuance and revocation. Credentials are 256-bit random bearer tokens, SHA-256 hashed at rest, scoped to an active member and role, and checked for expiry and revocation. The raw token is returned only at issuance.
- Zod contracts and stable structured application errors.
- A committed npm lockfile; CI installs with npm ci and compares generated Drizzle SQL and snapshot metadata with the committed migration artifacts.

## Data representation

Living-room brightness is stored as integer thousandths to avoid floating-point drift; application contracts use the documented 0.2–2.5 range. AC temperature is integer Celsius. State versions are non-negative. Event idempotency is scoped to session and key. PostgreSQL enforces the front-door locked/open interlock and a lowercase SHA-256 hex representation for credential hashes.

## Verification

CI applies the committed migration to an ephemeral PostgreSQL 16 instance before running integration tests. Coverage includes:
- Session creation and owner membership.
- Issuer-scoped identity isolation.
- Role allow-lists and revoked membership denial.
- Credential role matching, hash-at-rest, expiry, and revocation.
- Session-scoped doorbell idempotency.
- Front-door interlock and stale state-version conflicts.
- Concurrent mutations against the same expected version.
- A deterministic PostgreSQL row-lock wait assertion.
- Atomic preset application.
- Database foreign-key, uniqueness, and check constraints.

## Remaining gates

Select and implement the owner identity provider before exposing protected routes. The credential lifecycle is service-level only until that provider and owner reauthentication flow are configured; do not enable credential sharing yet. Validate Neon Realtime sealed-query authorization and reconnect behavior in a separate SDK spike. Complete actual 3D geometry, remote controls, audio and end-to-end synchronization in later milestones.

No external database, cloud project, credentials or deployment is created by this scaffold. Do not apply migrations to remote databases.
