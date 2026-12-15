# Production public registration readiness

SmartHouse supports open public email/password registration only when the production deployment explicitly opts in.

## Application gate

Set `PUBLIC_SIGN_UP_ENABLED=true` in the Vercel Production environment to allow registration requests on the Production deployment. The server checks all of the following:

- `NODE_ENV=production`
- `VERCEL_ENV=production`
- `PUBLIC_SIGN_UP_ENABLED=true` (exact lowercase value)

The flag is intentionally fail-closed. Development, automated tests, and Vercel Preview retain their existing testing registration behavior. Only the email/password registration endpoint is accepted. Registration payloads must contain a name (1–100 characters), valid email address, and password (12–128 characters). Client-supplied role or privilege fields are rejected.

## Required production prerequisites

Do not enable the Vercel flag until all of these have been verified:

1. A dedicated Production Neon database exists and the committed Drizzle migrations have been applied and checked against it.
2. Production `DATABASE_URL` points to that database.
3. Production `NEON_AUTH_BASE_URL` points to the correct database-scoped Neon Auth endpoint, and `NEON_AUTH_COOKIE_SECRET` is a unique secret of at least 32 characters.
4. The Production Neon Auth configuration enables email/password sign-in and new-user sign-up, requires email verification, and has a working email OTP delivery provider.
5. The canonical production hostname is configured as a trusted origin in Neon Auth.
6. A complete production smoke test confirms registration, OTP delivery, OTP verification, automatic session establishment, first-house creation, duplicate/retry safety, and tenant isolation.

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
