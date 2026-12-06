# Approved Engineering Specification — SmartHouse 3D Controller

## Approved runtime baseline

The original product specification named Next.js 15. The approved Phase 1 compatibility decision supersedes that version: implementation uses Next.js 16 App Router with React 19, TypeScript strict mode, Tailwind CSS 4, Drizzle ORM, PostgreSQL/Neon, Zod, Three.js, React Three Fiber, and Drei. See the Phase 1 dependency validation record for exact candidate versions and compatibility evidence.

## Product and architecture requirements

The application provides a full-screen 3D house display at /display and a responsive controller at /remote. The initial product is a simulation; physical IoT integrations are excluded.

Business logic belongs in application services, not 3D components. Owner sign-in uses Neon Auth (Managed Better Auth). Neon Auth sessions establish an issuer-scoped authenticated principal but do not grant a house role; the database membership record remains authoritative. Owner routes require a verified Neon Auth session. Sensitive credential issuance and revocation require recent owner authentication (session creation within five minutes). Self-service registration is not exposed in the application. Controller and display roles remain distinct, separately credentialed, and revocable. Display is read-only. Session IDs are not credentials. Access credentials must be independently random, stored as hashes, scoped to session and role, expiring, and revocable.

Persistent house state and transient events are separate. Mutations require authentication, membership/role authorization, Zod validation, optimistic state-version checks, domain rules, and transactional persistence. Scene presets are atomic. Doorbell events are idempotent.

Realtime subscriptions must be authorized server-side with sealed queries; the SDK behavior must be verified through a focused integration spike before relying on API assumptions. State reconciliation must handle disconnects, duplicates, stale snapshots, and out-of-order versions.

The 3D house is procedurally constructed. Rendering targets 60 FPS on explicitly documented reference hardware, using adaptive quality and resource disposal. Audio is synthesized in-browser and is not required for core functionality.

## Governance and deployment

Drizzle migrations are generated, reviewed, version-controlled, and tested. No unreviewed schema push is permitted. Vercel preview precedes production. Production requires staging acceptance and separate explicit authorization.
