/** Self-service registration is not part of the SmartHouse owner access model. */
export function isRegistrationRequestPath(pathname: string): boolean {
  return pathname === "/api/auth/sign-up" || pathname.startsWith("/api/auth/sign-up/");
}
