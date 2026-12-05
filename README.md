# Smart House 3D Agent

A browser-based smart-house simulation with a real-time 3D display and a separate remote-control interface.

> **Project status:** Approved architecture; Phase 1 repository and infrastructure planning.
>
> **Provisioning status:** No cloud infrastructure, database, authentication provider, or deployment has been provisioned. Production deployment is not authorized.

## Documentation

- [Approved Engineering Specification](docs/engineering-spec.md)
- [Phase 1 — Repository and Infrastructure Implementation Plan](docs/phase-1-repository-infrastructure-plan.md)
- [Application Dependency Baseline Validation](docs/application-dependency-baseline-validation.md)

## Product surfaces

- `/display` — read-only, full-screen 3D house display.
- `/remote` — authenticated controls for house state, presets, and events.

The initial product is a **simulation**. Physical IoT devices, MQTT, cameras, sensors, voice control, and autonomous AI control are out of scope.

## Approved engineering constraints

- Owner-controlled sessions with separate controller and display credentials.
- Random session identifiers; credentials are revocable and are never treated as session identifiers.
- Neon Realtime subscriptions use server-authorized sealed queries.
- State changes are transactional and use optimistic concurrency.
- Persistent events have stable IDs and deduplication semantics.
- Database changes use generated, version-controlled Drizzle migrations.
- Vercel preview is the first deployment target; production follows staging acceptance and separate authorization.
- The application baseline is Next.js 16 App Router with a compatible React 19 release.
- The 3D renderer uses adaptive quality and a measurable 60 FPS target on an agreed reference device.

## Current phase

Phase 1 is planning only. It covers dependency compatibility, repository structure, implementation order, credentials, cost exposure, and security boundaries. It does **not** create Neon/Vercel resources, configure secrets, run migrations against a remote database, or deploy the application.

See [Phase 1 plan](docs/phase-1-repository-infrastructure-plan.md) for the exact sequence and review gates.
