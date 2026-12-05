# Smart House 3D Agent — Approved Engineering Specification

**Version:** 2.1  
**Status:** Approved for implementation planning  
**Last reviewed:** 2026-12-05

## 1. Product definition

Smart House is a browser-based smart-house simulation with two application surfaces:

- **Display — `/display`:** full-screen, read-only 3D architectural cutaway. It reflects persisted house state and animates state changes.
- **Remote — `/remote`:** authenticated control interface for changing house state, activating presets, and generating events.

The first release simulates house behavior. It does not control physical devices.

## 2. Technology direction

| Area | Approved technology |
|---|---|
| Application | Next.js 16 App Router, React 19, TypeScript |
| Styling and icons | Tailwind CSS, lucide-react |
| Database | Neon PostgreSQL |
| Database access | `@neondatabase/serverless`, Drizzle ORM |
| Realtime | `@neon/realtime`, `@neon/realtime-react` |
| Validation | Zod |
| 3D | Three.js, `@react-three/fiber`, `@react-three/drei` |
| Hosting | Vercel |
| Source control | GitHub |
| Tests | Vitest and Playwright |

Exact package versions must be resolved together and locked in the repository after the compatibility spike described in the Phase 1 plan. Do not install prerelease renderer packages for the initial release without a separately reviewed reason.

## 3. Architecture boundaries

Use a layered architecture:

1. **Presentation:** route pages, remote controls, display layout, and 3D scene.
2. **Application services:** authentication, authorization, commands, presets, event creation, and query sealing.
3. **Domain:** validated house state, transition rules, concurrency rules, and event semantics.
4. **Persistence:** Drizzle schema, repositories, and generated migrations.
5. **Realtime adapter:** server-defined live queries and browser subscription client.

Browser components must not receive database credentials, signing secrets, raw privileged database access, or unrestricted query construction. Client-side validation improves UX but does not replace server-side validation and authorization.

## 4. Identity, sessions, and credentials

### Roles

- **Owner:** creates and manages a house session, controls membership, and revokes credentials.
- **Controller:** may issue authorized state mutations and commands.
- **Display:** read-only access to the authorized display state and event stream.

The owner identity provider and account recovery model remain an explicit design choice to settle before implementing authentication.

### Session and credential rules

- Generate session IDs and access credentials using a cryptographically secure random generator.
- A session ID is an identifier, never a bearer credential.
- Controller and display credentials are independent and role-scoped.
- Store credential hashes, not plaintext credentials.
- Support revocation and expiry; bind each credential to its session and role.
- Do not place secrets in URLs, browser local storage, client bundles, logs, analytics, or error messages.
- Use secure, HttpOnly, SameSite cookies for browser-held credentials where the selected authentication flow supports them.
- Rotate credentials on compromise and invalidate revoked credentials on subsequent requests.

## 5. Data model

The initial relational model contains the following tables. Exact column types, indexes, and foreign keys are to be finalized in the schema implementation and reviewed migration.

### `house_sessions`

Represents one simulated house and its current state.

Expected fields include:

- `id` — internal primary key.
- `session_id` — high-entropy public session identifier, unique.
- `owner_id` — reference to the selected owner identity.
- `time_of_day` — day/night state.
- Door and security state.
- Garage state.
- Light state and brightness.
- Fan state.
- AC state and temperature.
- Curtain state.
- `doorbell_counter` — non-negative display counter.
- `state_version` — monotonically increasing concurrency version.
- `created_at`, `updated_at` — timezone-aware timestamps.

### `house_members`

Maps authorized principals to a house session and role. Enforce uniqueness for the session/principal relationship and constrain roles to the approved role set.

### `session_credentials`

Stores credential hashes, role, session membership, creation/expiry/revocation timestamps, and any required rotation metadata. Never store raw credentials.

### `house_events`

Stores durable event records with stable event IDs, session association, event type, payload, creation time, and an idempotency key or equivalent uniqueness boundary. Event payloads must be schema-validated and must not contain credentials or secrets.

### Database invariants

Enforce invariants in PostgreSQL as well as application validation:

- Enumerated state values must be constrained.
- Brightness is within 0.2–2.5.
- AC setpoint is within 16–30 degrees Celsius.
- Counters and state versions are non-negative.
- Required foreign keys and unique constraints are present.
- Timestamps are timezone-aware.
- Every accepted state mutation advances `state_version` and updates `updated_at`.
- Event uniqueness prevents duplicate processing for a given idempotency scope.

## 6. Mutation and concurrency contract

Every mutation follows this sequence:

1. Authenticate the caller.
2. Resolve the target session from the credential, not from untrusted client claims.
3. Authorize the role and requested operation.
4. Parse and validate the request with Zod.
5. Begin a database transaction.
6. Apply domain transition rules and compare the supplied expected state version.
7. Persist the state change and any associated event atomically.
8. Increment `state_version`.
9. Commit and return the canonical state/version.

If the expected version is stale, return a conflict response with enough safe information for the client to refresh and reconcile. Do not silently overwrite a newer state.

For a state transition and event that must agree, write both in the same transaction. Select a Neon driver that supports the required transaction semantics; verify this in the Phase 1 compatibility spike rather than assuming that every HTTP driver path supports interactive transactions.

## 7. Domain behavior

Preserve these initial rules:

- Opening the front door unlocks the door.
- Locking the front door closes it before the locked state is committed.
- Doorbell activation increments the visible counter and creates a durable event.
- Presets: `AWAY_MODE`, `MOVIE_NIGHT`, and `MORNING_WAKE`.

Preset definitions must be centralized in domain/application code and applied atomically. The server remains authoritative; the browser must not implement an alternate version of the rules.

An alarm-breach workflow is not part of the initial release because there is no physical sensor/event source in scope.

## 8. Persistent events and delivery

- Persist events before acknowledging successful event-producing commands.
- Give each event a stable ID.
- Deduplicate on the server using a unique idempotency boundary.
- Deduplicate on clients by event ID.
- Define reconnect behavior so a display can recover missed events from durable storage rather than assuming a transient socket delivered everything.
- Treat event delivery as at-least-once unless the implementation proves a stronger guarantee. Client effects must therefore be idempotent.
- Separate durable business events from ephemeral animation state.

## 9. Neon Realtime

Use server-defined, authorized sealed queries. The server determines the authenticated session and query parameters; the browser receives only the sealed query material and permitted initial data.

Before building the full Realtime layer, run a small integration spike that verifies:

- Installed SDK package names and exact versions.
- Query definition using the selected Drizzle/SQL approach.
- Query sealing and renewal behavior.
- Session isolation across two test sessions.
- Authorization on initial query creation and renewal.
- Browser subscription and reconnect behavior.
- Row shape consistency between server initial data and live results.
- Event/state delivery behavior under reconnect and duplicate notifications.

Do not invent SDK method names or bypass query sealing. Keep database credentials and query-signing authority server-side.

## 10. 3D display and performance

Build the initial house from procedural Three.js geometry. Define and document a consistent coordinate system, room dimensions, wall/floor conventions, camera bounds, and object naming before scene implementation.

The scene must represent the approved state: doors, garage, lights, fan, AC, curtains, and day/night ambience. Animate visual transitions without writing animation frames back to React state or the database.

### Performance target

The target is 60 FPS on an agreed reference device and browser, measured with a repeatable test scene and documented methodology. Report frame-time percentiles and sustained performance, not only a single instantaneous FPS value.

Use adaptive rendering controls such as pixel-ratio caps, reduced effects on weaker devices, demand rendering when the scene is idle, and careful resource disposal. Avoid unnecessary component re-renders and per-frame React state updates. The reference device, browser version, test duration, and acceptable percentile threshold must be agreed before acceptance.

## 11. Audio

Use Web Audio for lock, doorbell, and alarm effects. Audio playback must respect browser user-gesture/autoplay restrictions. Provide mute/volume controls, resume the audio context only after an allowed user interaction, clean up resources, and prevent duplicate playback for duplicate event delivery.

## 12. Remote interface

The remote interface includes all original house controls, the three presets, and doorbell action. Brightness range: 0.2–2.5. AC setpoint range: 16–30 °C. Debounce high-frequency controls at approximately 120 ms for request coalescing, but do not rely on debounce for correctness.

The UI must show pending, success, conflict, offline/reconnecting, and failure states. Optimistic updates must be reversible on server rejection or version conflict. A reconnect must refresh canonical state.

## 13. Application contracts

Implement and test server-side contracts for:

- Create a house session.
- Retrieve authorized current state.
- Update one or more state fields with expected version.
- Apply a named preset.
- Trigger doorbell.
- Issue, rotate, and revoke controller/display credentials.
- Define, seal, and renew authorized Realtime queries.

Use typed request/response schemas. Do not expose raw database rows or internal credential records as public API contracts.

## 14. Repository structure

The proposed repository structure is documented in [Phase 1 — Repository and Infrastructure Implementation Plan](phase-1-repository-infrastructure-plan.md). It is a planned layout, not a claim that these files already exist.

## 15. Environments and deployment

Keep development, preview, and production isolated.

- Local development uses a dedicated development database and local-only secrets.
- Pull-request preview uses a separate preview database/branch and preview-only credentials.
- Production resources remain separate and are not created during Phase 1.
- Vercel preview is the first deployment target after implementation and staging prerequisites are reviewed.
- Production deployment requires staging acceptance and separate explicit authorization.

Never run migrations against production as part of a build. Use reviewed, generated migrations and an explicit migration execution step.

## 16. Quality gates

Required checks before a staging acceptance review:

- TypeScript: `npx tsc --noEmit`
- Lint: `npm run lint`
- Unit/integration tests: `npm test`
- Production build: `npm run build`
- Browser E2E: `npx playwright test`

Add focused tests for authorization, session isolation, invalid state, domain transitions, transaction rollback, stale-version conflicts, event idempotency, reconnect/replay, and revoked credentials.

## 17. Delivery phases

| Phase | Scope | Exit condition |
|---|---|---|
| 0 | Approved architecture and product boundaries | Decisions recorded and approved |
| 1 | Repository and infrastructure implementation planning | Dependencies, repository layout, credentials, cost, and security plan reviewed |
| 2 | Repository foundation and local developer workflow | App scaffold, quality gates, and CI pass locally/CI |
| 3 | Database schema and application services | Generated migrations and domain/mutation tests pass |
| 4 | Authentication and Neon Realtime | Role isolation, sealed queries, reconnect behavior verified |
| 5 | 3D display | Scene and state-driven animations meet performance acceptance |
| 6 | Remote UI and audio | Controls, presets, conflict handling, and audio behavior verified |
| 7 | Staging validation and deployment | Preview accepted; production separately authorized |

## 18. Non-goals for the initial release

Physical IoT integration, MQTT, cameras, sensors, voice assistants, native mobile apps, autonomous AI actions, and multi-property commercial administration are excluded.

## 19. Engineering governance

- Preserve the approved security boundaries.
- Prefer explicit domain contracts and database invariants over client-side assumptions.
- Review generated migrations before applying them.
- Pin and lock dependency versions after compatibility testing.
- Keep operational secrets out of source control and client bundles.
- Do not provision external infrastructure or deploy without explicit authorization.

## 20. Approval record

The following decisions are approved:

- Owner-controlled sessions with separate controller and display credentials.
- Random session IDs and revocable access credentials.
- Neon Realtime with server-authorized sealed queries.
- Transactional mutations with optimistic concurrency.
- Persistent event records with deduplication.
- Drizzle Kit generated and version-controlled migrations.
- Vercel preview first; production after staging acceptance.
- Adaptive rendering with a measurable 60 FPS target on reference hardware.
- Next.js 16 App Router with a compatible React 19 release, replacing the originally approved Next.js 15 baseline. This change was explicitly approved on 2026-12-05 before dependency resolution.

**Current authorization:** documentation and planning only. No infrastructure provisioning, remote database changes, secret configuration, or deployment is authorized by this specification.
