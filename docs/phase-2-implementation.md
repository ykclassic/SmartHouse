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

Neon Auth is selected and integrated for owner sign-in. The application exposes a sign-in-only route, a same-origin auth API proxy, and middleware protection for owner routes. Server-side principal mapping uses the verified Neon Auth user ID and the configured auth origin as issuer. Self-service sign-up is not exposed. Owner credential issuance/revocation require a recent-authentication context (session creation within five minutes) in addition to owner membership authorization. The Neon Auth branch URL, cookie secret, email provider, trusted origins, and owner account are not configured; live sign-in is therefore not yet accepted. Credential sharing remains disabled until the Neon Auth environment and owner reauthentication flow pass staging acceptance. Validate Neon Realtime sealed-query authorization and reconnect behavior in a separate SDK spike. Complete actual 3D geometry, remote controls, audio and end-to-end synchronization in later milestones.

No external database, cloud project, credentials or deployment is created by this scaffold. Do not apply migrations to remote databases.


## Neon Auth integration — implementation status

- Added the current `@neon/auth` Next.js SDK adapter (`@neon/auth/next` and `@neon/auth/next/server`).
- Added `/api/auth/[...path]` as the same-origin auth proxy.
- Added `/auth/sign-in` with email/password sign-in only; the application does not expose self-service sign-up.
- Added `/owner`, protected by the Next.js proxy and a server-side session check.
- Mapped only the verified Neon Auth user ID to the issuer-scoped application principal. Neon Auth authentication does not automatically assign the database owner role.
- Set a 30-second signed session-data cache and a five-minute recent-authentication window for owner credential issuance/revocation. A fresh sign-in is required after the window expires.
- Added configuration validation, principal mapping tests, reauthentication policy tests, and an integration test for stale-owner rejection.
- CI uses dummy non-production auth configuration only to compile and test; no live Neon Auth endpoint or secret is used.

**External configuration still required:** provision/enable Neon Auth on an explicitly authorized Neon branch, disable self-sign-up at the provider, configure email/password and trusted origins, create the owner account through the approved administration path, and add the branch URL plus a generated cookie secret to the appropriate local/preview secret store. None of those external changes have been made.


### Dependency-resolution note

The published `@neon/auth@0.8.2` manifest pins `@better-fetch/fetch@1.3.2`, while its permitted `@better-auth/core` range currently resolves to a release whose peer requires `@better-fetch/fetch@1.3.3`. The repository uses a narrowly scoped npm override for that one transitive package only. The lockfile was generated with strict peer-dependency resolution; the override does not disable or suppress peer checks.
