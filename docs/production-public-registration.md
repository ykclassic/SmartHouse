# Production public registration readiness

SmartHouse supports open public email/password registration only when the production deployment explicitly opts in.

## Application gate

Set `PUBLIC_SIGN_UP_ENABLED=true` in the Vercel Production environment to allow registration requests on the Production deployment. The server checks all of the following:

- `NODE_ENV=production`
- `VERCEL_ENV=production`
- `PUBLIC_SIGN_UP_ENABLED=true` (exact lowercase value)

The flag is intentionally fail-closed. Development, automated tests, and Vercel Preview retain their existing testing registration behavior. Only the email/password registration endpoint is accepted. Registration payloads must contain a name (1–100 characters), valid email address, and password (12–128 characters). Client-supplied role or privilege fields are rejected.

## Production infrastructure audit — 15 December 2026

The following were verified read-only during implementation:

- Vercel Production has entries for `DATABASE_URL`, `NEON_AUTH_BASE_URL`, and `NEON_AUTH_COOKIE_SECRET`. Secret values were not retrieved or exposed.
- The configured Neon Auth URL resolves to the dedicated Neon project branch named `production`, database `smarthouse_prod`.
- The production branch is ready and contains the SmartHouse application tables (`house_sessions`, `house_members`, `session_credentials`, and `house_events`) alongside the Neon Auth schema.
- Neon Auth currently has email/password enabled, but `allow_sign_up=false`; email verification is required, while `send_verification_email_on_sign_up=false` and `auto_sign_in_after_verification=false`.
- Neon Auth currently uses Neon's shared email provider. Actual OTP delivery has not yet been verified.
- Trusted origins include `https://smarthouse-production.vercel.app` and `https://smarthouse-production-tech-solut-hub.vercel.app`.
- Vercel project metadata reports SSO protection enabled for all deployment domains except custom domains. The current `.vercel.app` domains are not custom domains; confirm public visitor access or add a custom domain / change protection before public launch.

The application tables exist, but the standard `public.__drizzle_migrations` ledger lookup returned no relation. Migration history therefore cannot be confirmed from that ledger; schema/table presence alone is not proof that every migration has been applied.

## Required production prerequisites

Do not enable the Vercel flag until all of these have been verified:

1. Confirm the production database schema against the committed Drizzle migration and resolve the missing migration-ledger evidence without destructive changes.
2. Confirm Production `DATABASE_URL` points to the dedicated `smarthouse_prod` database.
3. Confirm Production `NEON_AUTH_BASE_URL` points to the production database-scoped Neon Auth endpoint, and `NEON_AUTH_COOKIE_SECRET` is a unique secret of at least 32 characters.
4. Configure Production Neon Auth to permit email/password sign-up, send an email-verification OTP on sign-up, require email verification, and automatically establish a session after successful verification (as expected by the existing onboarding flow).
5. Verify the email provider can deliver real OTP messages. The shared provider is currently configured; delivery is not yet proven.
6. Ensure the canonical public hostname is a trusted origin in Neon Auth and is reachable without Vercel SSO protection.
7. Run a production smoke test for registration, OTP delivery, OTP verification, session establishment, first-house creation, duplicate/retry safety, and tenant isolation.

Never reuse the development database or development Neon Auth branch for Production. Never expose database URLs or cookie secrets to browser code.

## Security behavior

- An unverified account cannot enter owner onboarding.
- The first house and owner membership are created transactionally after verified identity is established.
- The existing issuer-scoped principal mapping and active-membership authorization remain authoritative.
- Each verified new user receives an isolated house; client-submitted roles, house IDs, or owner IDs are not trusted.
- Passwords remain under Neon Auth control and are not persisted by the application.

## Rollout

Keep `PUBLIC_SIGN_UP_ENABLED` unset or set to `false` until all prerequisites and smoke tests pass. Then set it to the exact value `true` in the Vercel Production environment and redeploy. Preview and Production configuration must remain separate.

## Rollback

Set `PUBLIC_SIGN_UP_ENABLED=false` (or remove it) and redeploy. This blocks new registrations without deleting existing identities, houses, or memberships. Existing users can continue to sign in.
