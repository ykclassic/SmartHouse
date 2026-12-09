# Phase 2 — Application scaffold, database and backend foundation

## Delivered application foundation

- Strict TypeScript Next.js 16 / React 19 App Router scaffold, Tailwind CSS 4, lint/typecheck/test/build scripts and Playwright configuration.
- Launcher, display, remote and health endpoints. Disconnected/unconfigured states are explicit; no fake persistence is presented.
- Drizzle schema for sessions, members, role-scoped credentials and idempotent events, including timezone-aware timestamps and database constraints.
- Provider-neutral authenticated-principal contract. Authentication fails closed when the identity provider cannot establish a verified session.
- Principal identities are namespaced by issuer and subject to prevent equal subject strings from different issuers colliding.
- Transactional session creation, role authorization, optimistic state mutation, front-door interlock, atomic presets and idempotent doorbell event retrieval.
- Owner-authorized credential issuance and revocation. Credentials are 256-bit random bearer tokens, SHA-256 hashed at rest, scoped to an active member and role, and checked for expiry and revocation. The raw token is returned only at issuance.
- Zod contracts and stable structured application errors.
- A committed npm lockfile; CI installs with npm ci and compares generated Drizzle SQL and snapshot metadata with the committed migration artifacts.

## Data representation

Living-room brightness is stored as integer thousandths to avoid floating-point drift; application contracts use the documented 0.2–2.5 range. AC temperature is integer Celsius. State versions are non-negative. Event idempotency is scoped to session and key. PostgreSQL enforces the front-door locked/open interlock, credential hash format, session/member binding, and relevant uniqueness constraints.

## Verification status

The Phase 2 PR (#2) GitHub Actions CI run completed successfully on commit `9903125e7e10cbc86f76e4cbe50e32637d21ee77` (run `47544830773`). It passed strict `npm ci`, Drizzle migration generation/snapshot parity, ephemeral PostgreSQL 16 migration and schema checks, backend unit and PostgreSQL integration tests, TypeScript typecheck, ESLint, and the Next.js production build.

The owner authentication flow was corrected to use Neon Auth Email OTP for email verification and password setup/reset. An authenticated owner sign-in and restoration of the existing house session were subsequently confirmed in the Development Preview. This accepts the Phase 2 application/backend foundation for the development environment; it does not accept production onboarding, public self-registration, production deployment, or production authentication.

## Neon Auth integration and owner account setup

Neon Auth (Managed Better Auth) is the selected owner identity provider. The implementation includes:
- The current @neon/auth Next.js server and browser clients.
- A same-origin /api/auth/[...path] proxy.
- Testing-only self-registration at /auth/sign-up through the validated email/password endpoint.
- Owner sign-in at /auth/sign-in.
- Email verification at /auth/verify-email using `emailOtp.sendVerificationOtp({ email, type: "email-verification" })`, followed by `emailOtp.verifyEmail({ email, otp })`.
- Password setup/reset at /auth/forgot-password and /auth/reset-password using `emailOtp.sendVerificationOtp({ email, type: "forget-password" })` and `emailOtp.resetPassword({ email, otp, password })`.
- Owner route middleware and server-side session checks.
- Issuer-scoped mapping of the verified Neon Auth user ID to the application principal.
- A 30-second signed session-data cache and a five-minute recent-authentication window for sensitive owner credential issuance/revocation.

### Registration and privilege boundaries

For the testing environment, the same-origin auth proxy permits only POST `/api/auth/sign-up/email`. It validates a non-empty name (1–100 characters), email address, and password (12–128 characters); unsupported sign-up methods and malformed payloads are rejected. The account form calls Neon Auth email/password registration, requests an Email OTP, and sends the user to the email verification screen.

Email verification uses the `email-verification` OTP method. An unverified identity cannot enter the owner onboarding path. After successful verification, Neon Auth automatically establishes a session on the development branch and the verification page navigates to the protected owner route. The owner page derives the principal from the verified Neon Auth user ID and configured issuer. It never trusts an email address, owner ID, or session ID submitted by the browser.

The first house and owner membership are inserted in one PostgreSQL transaction. A transaction-scoped advisory lock keyed by the issuer-scoped principal serializes concurrent first-login requests. The service returns the existing house on retries, creates an active owner membership if the first house exists without one, and fails closed if an existing owner membership is revoked or has a different role. House authorization still requires a matching active membership; cross-tenant access returns the same not-found response as an unknown house.

### Testing onboarding versus production onboarding

Self-registration is enabled only as a testing workflow. It exists to let each test user create and own an isolated house. It is not the production account lifecycle. Production onboarding—including any invitation, identity proofing, house claim/creation, or account recovery process—will be designed and reviewed separately before production use. Do not enable this testing registration flow in a production deployment.

The password setup/reset UI requires 12–128 characters and confirmation. The same-origin auth proxy independently enforces 12–128 characters for the Email OTP password-reset endpoint as well as the standard reset/change endpoints. Neon Auth remains the password authority; the application does not persist or log password values. OTP expiry and rate limits are enforced by Neon Auth.

### Current development Neon Auth configuration

Read back from the dedicated development branch after the application-side registration and ownership safeguards were committed:
- Email/password authentication enabled.
- New-user sign-up enabled on the development/testing branch.
- Email verification required; OTP method selected.
- Verification email sent on sign-up and sign-in.
- Automatic sign-in after verification enabled.
- Session revocation after password reset enabled.
- Shared Neon email provider configured.
- Localhost and the SmartHouse development Preview origin are trusted.

These settings apply only to the dedicated development branch. Production authentication configuration remains unchanged.

Neon's shared email provider supports OTP verification and password reset; the dedicated test-email operation is not supported by that provider. Delivery and rate limits must therefore be validated through the actual owner email flow. A custom SMTP provider is a production-readiness decision, not part of this implementation.

### Phase 2 acceptance boundary

**Accepted:** the committed application scaffold, schema and migration baseline, transactional session/owner creation, role authorization, credential primitives, state mutation and event services, error contracts, CI quality gates, Development database connectivity, and authenticated owner dashboard/session restoration.

**Not included in this acceptance:** production onboarding or self-registration, production application authentication, production release, and Neon Realtime live synchronization. Realtime authorization, reconnect, renewal, and revocation are Phase 3 gates and must not be inferred from Phase 2 CI.

## Development infrastructure

A dedicated Neon development project has been provisioned with a PostgreSQL 18 development branch in AWS Europe Central 1 (Frankfurt). The separately provisioned production branch is PostgreSQL 16. The initial application migration has been applied to the development database, and the four application tables have been verified. A Vercel project named `smarthouse-development` is linked to this repository and has Preview-scoped environment variables. An explicit Preview deployment was verified previously; a new deployment is required for the latest commits.

The development Preview project has a successful READY deployment for commit `bdfb119` (the first branch build after the Realtime typing fixes). Newer feature-branch commits are queued for Preview builds; the current branch head still needs its own completed deployment and browser acceptance. No Production deployment was promoted as part of this work.

Post-Phase-2 infrastructure update (2026-12-06): a dedicated Neon Production project and a separate Vercel Production project were provisioned. The application migration was applied to the production database and the four application tables were verified using the least-privilege application role. A READY Production-target deployment has not been verified in the current deployment records. The latest deployment attempt from the Phase 3 feature branch on the Production Vercel project was a Preview target and failed during page-data collection because it did not receive the Production-scoped `DATABASE_URL`. The Production project does have `DATABASE_URL`, `NEON_AUTH_BASE_URL`, and `NEON_AUTH_COOKIE_SECRET` configured for the Production target only. Production Realtime remains disabled and no Production Realtime endpoint or secret is configured. Full application-level production database, authentication, and Realtime acceptance remains outstanding. This later provisioning did not change the Development/Preview database or Neon Auth configuration. The Vercel Hobby plan still does not provide every policy control required to guarantee that Git-triggered Production deployments are disabled.

## Remaining product work

Complete actual 3D geometry, responsive remote controls, audio, and end-to-end synchronization in later milestones. Keep display and controller credentials separate from owner identity. Do not expose database credentials, Neon Auth cookie secrets, raw bearer credentials, or privileged database access to browser code.

Production deployment and any Production configuration changes require separate explicit authorization.
