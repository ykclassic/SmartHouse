# Phase 4 — 3D House Engine

**Status:** In progress  
**Implementation branch:** `feat/phase-4-3d-house`  
**Specification basis:** Smart House 3D Controller, approved implementation blueprint v2.0

## Product priority

The `/display` route is the primary SmartHouse experience. It presents a full-screen architectural cutaway of the simulated house. The `/remote` route remains a companion controller and is not the focus of this phase.

The renderer is a client-side React Three Fiber scene in the existing Next.js application. It consumes authorized, read-only house state from the existing display realtime subscription. It must not write persistent state or contain domain/business logic.

## Coordinate system and layout

- Right-handed Three.js world coordinates: **+X** is the house's right, **+Y** is up, and **+Z** points toward the open/front side of the cutaway.
- Main house footprint: approximately 12.4 world units wide (X: -6.2 to +6.2) and 8.4 units deep (Z: -4.2 to +4.2).
- Main wall height: 3.1 units; floor datum: Y = 0.
- Living room: west/left bay, approximately X: -6.0 to 0, Z: -4.0 to +4.0.
- Bedroom: rear/east bay, approximately X: 0 to +6.0, Z: -4.0 to 0.
- Kitchen: front/east bay, approximately X: 0 to +6.0, Z: 0 to +4.0.
- Attached garage: east of the main house, approximately X: +6.1 to +11.1, Z: -2.6 to +2.6.
- The front wall and roof are intentionally open to provide the architectural cutaway view. Rear and side walls, room dividers, floor slabs, windows, and the porch establish the house structure.
- Initial camera: [12, 10, 14], with constrained orbit controls and a minimum polar angle above the ground plane.

## Implemented in this Phase 4 branch

- Promoted the scene to a full-screen display rather than a diagnostics card.
- Kept the display's authorized state subscription as the sole source of persistent state.
- Procedural house shell, room floors, partitions, windows, porch, furniture, and garage vehicle.
- Animated hinged front door and visible lock indicator.
- Segmented garage door panels with staggered upward movement.
- Ceiling fan acceleration/deceleration rather than an instantaneous constant-speed toggle.
- Sliding bedroom curtains.
- Room lighting intensity transitions and day/night ambient/ground/background transitions.
- Security beacon animation and AC temperature indicator.
- Doorbell event visual pulse for newly received events only; initial snapshots do not replay the doorbell effect.
- Room selection labels are local display interactions only and do not mutate house state.
- Adaptive pixel ratio is enabled through React Three Fiber/Drei adaptive DPR support; shadow-map size is reduced from the prototype baseline.
- Collapsible diagnostics retained as a secondary display tool.

## Architectural boundaries

- Rendering components receive typed, read-only state props.
- The display remains a read-only role; no scene interaction is allowed to bypass controller authorization or server-side mutation services.
- Persistent device state remains in PostgreSQL; transient visual effects (doorbell flash, animation progress, fan rotation) remain client-side.
- Doorbell audio remains opt-in and initialized only by a user gesture.
- No physical IoT devices, hardware protocols, camera feeds, or sensor integrations are introduced.

## Remaining Phase 4 work

1. Validate and refine geometry, room proportions, material quality, door/garage clearances, and mobile composition using real browser screenshots.
2. Extend adaptive performance handling to shadow quality and scene complexity; the current branch adapts pixel ratio, but shadow-map resolution is still fixed. Retain animation smoothness without excessive React state updates.
3. Add browser-level coverage for display rendering, room labels, responsive viewport behavior, and live state-to-animation transitions.
4. Measure FPS and GPU/memory behavior on documented desktop and mobile reference devices. Do not claim the 60 FPS target until median and low-percentile measurements are recorded.
5. Verify that reconnects, stale state, and out-of-order state versions cannot cause visual regression; the highest valid state version must remain authoritative.
6. Run the required gates: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`, and `npx playwright test`.

## Acceptance gate

Phase 4 is not complete merely because the model renders. Acceptance requires all specified house objects to be visible, state-driven transitions to work, day/night and door/garage motion to animate, no material memory leaks, responsive interaction, and documented performance measurements against a declared reference configuration.

## Current integration baseline

This branch is stacked on `fix/phase-3-realtime-acceptance`, which in turn is based on `feat/phase-3-realtime-sessions`. The Phase 3 acceptance head passed GitHub Actions CI run #278; this branch inherits that validated Phase 3 code and adds the 3D display. Playwright now uses `localhost` consistently for its Next.js development server so the client hydrates and form submission tests exercise the actual React handlers. The 3D display remains a read-only consumer of the authorized Realtime state and event streams. Phase 4 remains in progress until visual, cross-client animation, performance, and lifecycle acceptance evidence is recorded.
