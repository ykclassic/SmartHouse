# Phase 3 — Realtime infrastructure and authorized sessions

## Scope

**Acceptance status:** implementation and automated CI are in place; Phase 3 is **not yet accepted**. Live cross-device, revocation, renewal, and reconnect evidence remains mandatory.

Phase 3 implements the authorization and synchronization boundary between an owner, controller clients, and read-only display clients. The current development branch also includes the first playable procedural 3D house scene and a mobile-first remote-control surface as the birthday-demo experience; hardware integrations remain out of scope.

The work is isolated on `feat/phase-3-realtime-sessions`. Realtime is enabled on the isolated PostgreSQL 18 development branch only. Production Realtime remains disabled and the production database has not been changed.

## Neon Realtime compatibility findings

The repository already pins these packages in its lockfile:

- `@neon/realtime`
- `@neon/realtime-drizzle`
- `@neon/realtime-react`

The implementation uses the documented server-only `createRealtime()` API with `drizzleAdapter()`, and the browser `createRealtimeClient()` API with `drizzleParsers`.

Neon documentation confirms:
- Live queries must be deterministic and read-only.
- Tables need stable replica identity; the current application tables have primary keys.
- Realtime does not support PostgreSQL RLS yet. Authorization must therefore happen in trusted server code and the sealed query itself must include the exact session filter.
- Sealed queries are short-lived (currently 60 seconds); the display client requests a replacement every 45 seconds and re-subscribes.
- Realtime is available in `aws-eu-central-1`, the project's region.
- Realtime enablement turns on logical replication and restarts every compute in the Neon project, dropping active connections.

Compatibility item requiring a live spike: the Neon Realtime Quickstart currently says to use PostgreSQL 18, while Neon’s PostgreSQL version support page lists versions 14–18 as supported and only explicitly excludes PostgreSQL 19 from Realtime. The live Neon project inventory now confirms that the isolated development branch runs PostgreSQL 18, satisfying the Quickstart's stated PostgreSQL 18 baseline. The separate production branch runs PostgreSQL 16. The SDK still requires a live compatibility and authorization spike on the development branch before acceptance.

References:
- https://neon.com/docs/realtime/quickstart
- https://neon.com/docs/realtime/overview
- https://neon.com/docs/realtime/guides/queries
- https://neon.com/docs/realtime/guides/subscribing
- https://neon.com/docs/realtime/sdks/typescript/backend
- https://neon.com/docs/realtime/sdks/typescript/client
- https://neon.com/docs/realtime/sdks/typescript/drizzle
- https://neon.com/docs/postgresql/postgres-version-support

## Implemented on this branch

### Server-side Realtime capability issuer

- `src/lib/realtime/config.ts` validates the database URL, database name, branch-scoped Realtime secret, and Realtime endpoint URL.
- `src/services/realtime.server.ts` lazily creates a server-only Realtime capability issuer with the Drizzle adapter. The signing secret is never imported by browser code.
- `src/services/display-query.server.ts` resolves display and controller credentials against PostgreSQL, verifies their exact session and role, and seals deterministic read-only queries filtered by the requested session ID.
- Display queries expose session-scoped house state and house events; controller queries expose only the current session's house state. Neither query exposes owner identity, member records, or credential hashes.
- `GET /api/session/:sessionId/realtime` renews the controller's short-lived sealed state query using its path-scoped HttpOnly controller cookie. The route deliberately remains beneath `/api/session/:sessionId` so the existing cookie path is honored.

### Credential issuance and exchange

- `src/services/session-access.service.ts` creates a controller/display member and its independent 256-bit bearer credential in one database transaction.
- The owner API requires a recent owner-authentication context, owner membership, and a strict Zod payload.
- Only the SHA-256 digest is stored. The raw credential is returned once.
- Controller and display credentials are separate roles; a display credential cannot pass controller authorization.
- The exchange endpoints validate the credential, bind it to the requested session, and place it in a path-scoped HttpOnly, SameSite=Strict cookie. Raw credentials are not placed in URLs or browser persistent storage.
- Mutating API endpoints enforce exact same-origin checks in addition to cookie and role authorization.
- Credential expiry and revocation are rechecked against PostgreSQL for every request, so revocation takes effect without waiting for a cookie expiry.

### Controller API

- `POST /api/session/:sessionId/controller` exchanges a controller bearer for an HttpOnly cookie.
- `GET /api/session/:sessionId/state` reads the current persisted state.
- `PATCH /api/session/:sessionId/state` applies Zod-validated, expected-version mutations.
- `POST /api/session/:sessionId/presets` applies atomic presets with expected-version checks.
- `POST /api/session/:sessionId/doorbell` persists an idempotent doorbell event.
- `DELETE /api/session/:sessionId/controller` clears the browser's controller cookie.

Every controller operation verifies the credential is active, belongs to the requested session, and has both `controller` role and `controller` credential type.

### Display API and client

- `POST /api/realtime/display/:sessionId` exchanges a display bearer for an HttpOnly cookie and returns a short-lived sealed query.
- `GET /api/realtime/display/:sessionId` renews the sealed query after revalidating the database credential.
- `DELETE /api/realtime/display/:sessionId` clears the browser's display cookie.
- `DisplayRealtimePanel` subscribes to state and event queries, applies ordered raw row updates, renews capabilities before expiry, deduplicates events, and unsubscribes on unmount.
- `HouseScene` renders a procedural cutaway house using React Three Fiber primitives, with animated doors, garage, fan, curtains, room lights, day/night appearance, thermostat and an optional synthesized doorbell chime.
- `/remote` provides mobile controls for all persisted house-state fields, brightness, temperature, security, doorbell and scene presets. It uses optimistic feedback and expected-version writes, subscribes to the controller-scoped live state query, and renews its capability every 45 seconds.
- The owner access manager can issue and exchange controller/display credentials in one action on the current browser, while retaining separate revocable credentials for a second device.

### Owner UI

The owner page now exposes one-tap launch actions for the current browser and a separate credential-issuing workflow for another device. Shared credentials expire between 1 and 720 hours, are shown only once, and can be revoked.

## Environment variables

The following are configured in the Development Preview environment only, scoped to `fix/phase-3-realtime-acceptance`:

- `DATABASE_URL`
- `NEON_AUTH_BASE_URL`
- `NEON_AUTH_COOKIE_SECRET`
- `NEON_REALTIME_URL`
- `NEON_REALTIME_SECRET`

The two secret values are sensitive server-side variables. None of these variables is prefixed with `NEXT_PUBLIC_`; secrets must never enter a browser bundle. The older `feat/phase-3-realtime-sessions` branch has its own Preview-scoped settings.

## Development Realtime infrastructure now configured

- Neon project: `SmartHouse-Development-PG18`; branch: `development`; PostgreSQL 18.
- Realtime state: enabled, applied, revision 2.
- Allowed origins currently contain four previously approved Development Preview origins and no wildcard. They do **not** yet include the latest `fix/phase-3-realtime-acceptance` Preview alias or the Phase 4 Preview alias. Realtime browser tests must remain blocked until the exact Preview origins are added to the Development branch allowlist.
- Vercel Preview variables for the Phase 3 acceptance branch are scoped to `fix/phase-3-realtime-acceptance`; Production targets were not added.
- The controller live-query route uses the existing controller cookie path, and a route-level regression test covers missing, valid, and revoked/expired credentials.

## Automated verification and remaining live acceptance

The GitHub Actions CI run for the original Phase 3 implementation (run `47931666219`) passed. The Phase 3 acceptance follow-up passed its current-head CI run #278 (`48383285875`) on commit `32540208c8e73ec107cdfecf9e448e811722beb3`, including migration parity, PostgreSQL integration, 68 unit/integration tests, typecheck, lint, and production build. The corresponding Development Preview reached `READY`. The Development Preview for commit `9d5766b653b152df0bfea88b6279b2043309aa59` reached `READY`, and the unauthenticated route inspection confirmed that the landing, owner sign-in, display, remote, and auth pages render. That inspection did not authenticate an owner or test Realtime.

The display event query now uses a descending, bounded 1,000-event window. An ascending fixed limit would otherwise stop including newly inserted events after the first 1,000 matching rows.



1. TypeScript typecheck, lint, unit tests, PostgreSQL integration tests, production build, and Playwright.
2. Run the live Neon SDK spike against the isolated development branch:
   - create a sealed display query only after validating a display credential;
   - reject controller credentials, revoked credentials, expired credentials, and credentials for another session;
   - verify the browser receives only the authorized session's rows;
   - mutate state from an authorized controller and observe it on the display;
   - prove a display credential cannot call state mutation, preset, or doorbell endpoints;
   - test multiple displays, reconnect, query renewal, duplicate event delivery, and out-of-order state versions.
3. Verify that a revoked credential stops both future API access and future query renewal.
4. Record live test evidence and the exact Neon SDK/package versions.

## Infrastructure change requiring explicit target authorization

Neon documents that enabling Realtime restarts all computes in the project, not only the selected branch. The development project is PostgreSQL 18 and Realtime is enabled there. The separate production project is PostgreSQL 16 and remains Realtime-disabled. All live verification must use the development project only.

The remaining acceptance work is an authenticated live SDK/browser test of remote-to-display and display-to-remote state propagation, controller revocation, display renewal, reconnect, and denial of further authorization after revocation. The current branch-scoped environment variables are present and the Preview build is `READY`, but its hostname is not yet in Neon Realtime's allowed-origin list. Vercel SSO was not observed to block the unauthenticated Preview routes; owner authentication is still required for credential issuance and live session testing. Do not mark Phase 3 accepted until the allowlist, owner session, live browser tests, and current-head CI all pass.

## PR #5 acceptance follow-up

The follow-up adds an owner-authenticated credential inventory that returns metadata only, reflects both credential and member revocation status, and supports individual credential revocation. Controller and display subscriptions renew sealed capabilities after transient Realtime errors; rejected display renewal closes its client and subscriptions. The display event query uses a deterministic descending window of the latest 1,000 events so long-lived sessions continue to observe newly created events.

Automated regression coverage now includes credential inventory/revocation lifecycle and the bounded display event query. A fresh CI run on the current PR #5 head and authenticated live browser acceptance are still required.
