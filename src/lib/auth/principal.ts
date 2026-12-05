export type AuthenticatedPrincipal = Readonly<{
  subject: string;
  issuer: string;
}>;

export interface AuthenticationProvider {
  authenticate(request: Request): Promise<AuthenticatedPrincipal | null>;
}

/**
 * Namespaces subjects by issuer so two identity providers cannot accidentally
 * map the same subject string to the same house membership.
 */
export function principalKey(principal: AuthenticatedPrincipal): string {
  const issuer = principal.issuer.trim();
  const subject = principal.subject.trim();

  if (!issuer || !subject || issuer.length > 512 || subject.length > 512) {
    throw new Error("INVALID_AUTHENTICATED_PRINCIPAL");
  }

  return JSON.stringify([issuer, subject]);
}
