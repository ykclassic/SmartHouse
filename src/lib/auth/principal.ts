export type AuthenticatedPrincipal = Readonly<{
  subject: string;
  issuer: string;
}>;

export interface AuthenticationProvider {
  authenticate(request: Request): Promise<AuthenticatedPrincipal | null>;
}

/**
 * Namespaces subjects by issuer so equal subject strings from different
 * identity providers cannot map to the same house membership. Claim values
 * are opaque identifiers: validate them, but never normalize or trim them.
 */
export function principalKey(principal: AuthenticatedPrincipal): string {
  const { issuer, subject } = principal;

  if (
    typeof issuer !== "string" ||
    typeof subject !== "string" ||
    !issuer.trim() ||
    !subject.trim() ||
    issuer.length > 512 ||
    subject.length > 512
  ) {
    throw new Error("INVALID_AUTHENTICATED_PRINCIPAL");
  }

  return JSON.stringify([issuer, subject]);
}
