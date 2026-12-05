import "server-only";
import { AppError } from "@/lib/errors";
import { readNeonAuthConfig } from "./config";
import { auth } from "./server";
import { assertRecentAuthentication, type OwnerAuthorizationContext } from "./owner-context";
import { principalFromNeonAuthUser } from "./principal";

/** Build a recent owner context from a verified Neon Auth session. */
export async function getRecentOwnerAuthorizationContext(): Promise<OwnerAuthorizationContext> {
  const { data, error } = await auth.getSession();
  if (error || !data?.session || !data.user) {
    throw new AppError("UNAUTHENTICATED", "Sign in is required.", 401);
  }
  const principal = principalFromNeonAuthUser(data.user.id, readNeonAuthConfig().issuer);
  if (!principal) {
    throw new AppError("UNAUTHENTICATED", "The authenticated identity is invalid.", 401);
  }
  const authenticatedAt = data.session.createdAt;
  assertRecentAuthentication(authenticatedAt);
  return { principal, authenticatedAt };
}
