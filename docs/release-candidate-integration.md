# SmartHouse release-candidate integration and acceptance

## Architecture decision

The release candidate is based on `feat/phase-4-3d-house` at `6b5e2faaa7e831e6a7de3e415628b63c55087c34`, which already contains the Phase 3 authorized session foundation, Phase 3 acceptance follow-up, and the Phase 4 3D display.

The owner workspace is the trusted control plane and now includes the integrated 3D dashboard:
- Neon Auth verifies the owner and email verification state.
- The owner session and active owner membership are resolved server-side.
- `SessionAccessManager` issues distinct controller and read-only display credentials.
- Raw credentials are shown only once and only their SHA-256 digests are persisted.
- Controller and display clients exchange credentials for separate path-scoped HttpOnly cookies.
- Every controller/display API request resolves the cookie credential against PostgreSQL and checks role, session, expiry, and revocation.
- The display receives only sealed, session-filtered read-only state and event queries.
- Controller mutations pass through server authorization and optimistic version checks.

The owner workspace presentation from PR #7 has now been ported into this release-candidate branch and adapted as the trusted owner control plane. `/owner` retains owner-authenticated, server-authorized house mutations and embeds `SessionAccessManager` for separate controller/display credential issuance, inventory, launch and revocation. `/remote` and `/display` continue to use their own role-scoped HttpOnly credential cookies and Realtime capabilities; the owner session is not reused as a controller or display credential. The owner workspace currently refreshes its own state using a four-second owner-authorized polling fallback. Controller-to-display synchronization is implemented through Neon Realtime; do not describe owner polling as Realtime.

## Development-only environment

- Neon project: `SmartHouse-Development-PG18`
- Branch: `development` (`br-aged-breeze-bhgrwrlu`)
- Realtime: enabled; no wildcard origin.
- The current Phase 4 Preview origin `https://smarthouse-development-c3uoeffk6-tech-solut-hub.vercel.app` is present in the Neon Realtime allowlist.
- A dedicated `smarthouse_app` PostgreSQL role was created with read/write access to the four application tables; table privileges were checked. The release-candidate `DATABASE_URL` uses this least-privilege role rather than the database owner.
- All five required environment variables (`DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`) are scoped to the `feat/smarthouse-release-candidate` Preview only. The cookie-signing secret is fresh for this branch; the Realtime signing secret is the existing Development branch secret.
- Production Neon remains Realtime-disabled. No Production environment or secret changes are part of this work.
- Vercel Deployment Protection currently intercepts the Preview before the application is served to an unauthenticated browser. Do not disable that protection as a workaround; use an approved authenticated browser profile for visual acceptance.

## Automated lifecycle coverage

The credential integration suite covers:
- Controller and display issuance with 256-bit random tokens.
- SHA-256-at-rest storage and role/session binding.
- Recent owner authentication requirement.
- Non-owner rejection.
- Metadata-only inventory.
- Revocation and rejection of revoked credentials.
- Expiry and rejection of expired credentials.

Route-level tests cover sealed query issuance and authorization denial. Capability renewal is expected every 45 seconds; each renewal revalidates the cookie credential against PostgreSQL before issuing a replacement short-lived sealed query.

## Required live acceptance evidence

Automated CI is not a substitute for the following:
1. Sign in as a verified owner on an authorized Preview browser profile.
2. Launch the controller on browser A and a separate display credential on browser B.
3. Mutate a house control on A and verify the display on B receives the corresponding state update from Neon Realtime without polling.
4. Mutate state from a second authorized controller and verify both clients converge on the highest state version.
5. Verify display credentials cannot call controller mutation endpoints and controller credentials cannot request display event history.
6. Revoke a connected controller and verify the next capability renewal is denied.
7. Revoke a connected display and verify the next renewal is denied and subscriptions stop.
8. Verify expiry behaves the same as revocation.
9. Verify renewal succeeds before expiry, transient disconnect reconnects, and stale/out-of-order versions cannot regress rendered state.
10. Verify the 3D display at desktop and mobile viewport sizes, including all scene objects and state-driven animations.
11. Record FPS, frame-time distribution, memory behavior, and browser console errors on declared reference devices.

## Release gate

This branch is a candidate only. Do not merge or deploy to Production until:
- Current-head CI passes.
- The exact Preview deployment is READY and is the expected Development project/Preview target.
- Authenticated independent-browser Realtime acceptance is recorded.
- Credential lifecycle tests pass against the isolated Development database.
- Mobile/desktop 3D visual and performance acceptance is recorded.
- Independent code review has no unresolved critical/high findings.
- The owner explicitly approves the production release.

No Production database, secrets, Realtime settings, or deployment targets are changed by this branch.
