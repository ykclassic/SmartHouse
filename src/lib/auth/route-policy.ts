/** Self-service registration is not part of the SmartHouse owner access model. */
export function isRegistrationRequestPath(pathname: string): boolean {
  return pathname === "/api/auth/sign-up" || pathname.startsWith("/api/auth/sign-up/");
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
