# House Dashboard and 3D Display

## Scope

This feature connects the existing verified-owner house provisioning and persisted house-state services to user-facing pages. It does not add a database migration or connect physical IoT hardware.

## Routes

- `/owner`: verified owner dashboard with the 3D scene, house controls, state summary and presets.
- `/display`: verified owner, read-only 3D view.
- `/remote`: verified owner controller surface.
- `/api/owner/house`: server-side house API.

All page routes require an authenticated, email-verified Neon Auth user. The owner principal is derived from the Neon Auth user ID and configured issuer. The API resolves the current owner's house on the server and checks the active owner membership. It does not accept a client-supplied session ID, owner ID or role as an authorization selector.

## API contract

### GET /api/owner/house

Returns the authenticated owner's current house state. The endpoint creates the first house only if a verified owner does not yet have one. Responses are private and non-cacheable.

### PATCH /api/owner/house

Accepts `{ expectedVersion, changes }`. The changes object is strictly validated against the existing house-state schema. The server applies the update using the existing transactional state service. A stale version returns HTTP 409 and does not overwrite a newer state.

### POST /api/owner/house

Accepts `{ expectedVersion, preset }` for one of the existing atomic presets: `AWAY_MODE`, `MOVIE_NIGHT`, or `MORNING_WAKE`.

## State and synchronization

The API exposes only the fields needed by the dashboard and converts persisted living-room brightness from milli-units to a display multiplier. The owner workspace refreshes its owner-authorized state every four seconds as a fallback and uses optimistic concurrency. Controller and display devices use separate role-scoped credentials and the authorized Neon Realtime subscription path implemented in Phase 3/4. The four-second owner refresh is not presented as Neon Realtime.

The four-second polling mechanism is a deliberate first implementation. It is not a Neon Realtime subscription and can have up to approximately four seconds of cross-view update latency, plus network time.

## 3D scene

The React Three Fiber scene is procedural and uses low-complexity geometry rather than external model assets. The current simulated layout includes living room, kitchen and bedroom spaces. Saved state controls day/night lighting, room lights, living-room brightness, fan animation, door/garage indicators and bedroom curtain positions.

The model is illustrative, not a construction-accurate floor plan. The AC target is displayed in the dashboard but does not affect a physical climate-control system.

## Security boundaries

- Verified identity is required for page access and API access.
- House identity is derived server-side from the authenticated principal.
- Active owner membership is checked before returning or mutating state.
- Request schemas reject unknown fields and enforce the existing state constraints.
- The existing transactional state service preserves front-door interlocks and state-version conflict behavior.
- No migration, production database write, or production deployment is part of this feature PR.

## Known follow-up work

1. Review the Preview experience on mobile and desktop.
2. Complete independent-browser live acceptance for role-scoped controller/display credential issuance, revocation, expiration, renewal and reconnect.
3. Consider replacing owner-only polling with an owner-scoped Realtime query only after the authorization model explicitly supports it; controller/display Realtime must remain role-scoped.
4. Expand the procedural house model or replace it with an optimized, authored GLB model once the intended floor plan and visual design are approved.
5. Add authenticated end-to-end tests for sign-in, house display, mutations, sign-out and cross-account isolation.
