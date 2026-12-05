export type AuthenticatedPrincipal = Readonly<{ subject: string; issuer: string }>;
export interface AuthenticationProvider {
  authenticate(request: Request): Promise<AuthenticatedPrincipal | null>;
}

/** Namespace opaque subject IDs by issuer; never normalize or trim claims. */
export function principalKey(principal: AuthenticatedPrincipal): string {
  const { issuer, subject } = principal;
  if (
    typeof issuer !== "string" || typeof subject !== "string" ||
    !issuer.trim() || !subject.trim() || issuer.length > 512 || subject.length > 512
  ) throw new Error("INVALID_AUTHENTICATED_PRINCIPAL");
  return JSON.stringify([issuer, subject]);
}

/** Map only a user ID from a verified Neon Auth session; email is not identity. */
export function principalFromNeonAuthUser(userId: unknown, issuer: string): AuthenticatedPrincipal | null {
  if (typeof userId !== "string") return null;
  const principal = { issuer, subject: userId };
  try { principalKey(principal); return principal; }
  catch { return null; }
}


/** Only verified Neon Auth identities may enter the house-onboarding workflow. */
export function principalFromVerifiedNeonAuthUser(
  userId: unknown,
  emailVerified: unknown,
  issuer: string,
): AuthenticatedPrincipal | null {
  if (emailVerified !== true) return null;
  return principalFromNeonAuthUser(userId, issuer);
}
