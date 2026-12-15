import { z } from "zod";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().email().max(320),
  password: z.string().min(12).max(128),
}).strict();

/** Match all Better Auth registration routes so unapproved methods fail closed. */
export function isRegistrationRequestPath(pathname: string): boolean {
  return pathname === "/api/auth/sign-up" || pathname.startsWith("/api/auth/sign-up/");
}

/**
 * Allow public registration in production only after an explicit deployment-level
 * opt-in. Development, tests, and Preview retain their existing testing workflow.
 * Unknown environments and production without the exact "true" flag fail closed.
 */
export function isSelfRegistrationEnabled(
  env: Partial<Pick<NodeJS.ProcessEnv, "NODE_ENV" | "VERCEL_ENV" | "PUBLIC_SIGN_UP_ENABLED">> = process.env,
): boolean {
  const isTestingEnvironment =
    env.NODE_ENV === "development" ||
    env.NODE_ENV === "test" ||
    (env.NODE_ENV === "production" && env.VERCEL_ENV === "preview");

  const isExplicitlyEnabledProduction =
    env.NODE_ENV === "production" &&
    env.VERCEL_ENV === "production" &&
    env.PUBLIC_SIGN_UP_ENABLED === "true";

  return isTestingEnvironment || isExplicitlyEnabledProduction;
}

/** Permit only Better Auth's email/password registration method. */
export function isAllowedEmailRegistrationPath(pathname: string): boolean {
  return pathname === "/api/auth/sign-up/email";
}

export function hasValidRegistrationPayload(payload: unknown): boolean {
  return registrationSchema.safeParse(payload).success;
}

const PASSWORD_MUTATION_PATHS = new Set([
  "/api/auth/reset-password",
  "/api/auth/change-password",
  "/api/auth/email-otp/reset-password",
]);

/** Apply the owner password policy at the same-origin server boundary, not only in the UI. */
export function isPasswordMutationRequestPath(pathname: string): boolean {
  return PASSWORD_MUTATION_PATHS.has(pathname);
}

export function hasValidOwnerPasswordPayload(payload: unknown): boolean {
  if (typeof payload !== "object" || payload === null) return false;

  const candidate = payload as { newPassword?: unknown; password?: unknown };
  const password = candidate.newPassword ?? candidate.password;
  return typeof password === "string" && password.length >= 12 && password.length <= 128;
}
