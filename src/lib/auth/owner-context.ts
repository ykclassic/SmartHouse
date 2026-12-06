import { AppError } from "@/lib/errors";
import type { AuthenticatedPrincipal } from "./principal";

export const OWNER_REAUTHENTICATION_WINDOW_MS = 5 * 60 * 1000;
export type OwnerAuthorizationContext = Readonly<{
  principal: AuthenticatedPrincipal;
  authenticatedAt: Date;
}>;

/** A new Neon Auth session is required for sensitive owner actions every five minutes. */
export function assertRecentAuthentication(authenticatedAt: Date, now: Date = new Date()): void {
  const authenticatedAtMs = authenticatedAt.getTime();
  const nowMs = now.getTime();
  const ageMs = nowMs - authenticatedAtMs;
  if (
    !Number.isFinite(authenticatedAtMs) || !Number.isFinite(nowMs) ||
    ageMs < 0 || ageMs > OWNER_REAUTHENTICATION_WINDOW_MS
  ) {
    throw new AppError(
      "REAUTHENTICATION_REQUIRED",
      "Please sign in again before performing this action.",
      401,
    );
  }
}
