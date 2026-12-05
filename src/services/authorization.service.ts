import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { houseMembers } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { principalKey, type AuthenticatedPrincipal } from "@/lib/auth/principal";

export type SessionRole = "owner" | "controller" | "display";

export async function requireSessionRole(
  sessionId: string,
  principal: AuthenticatedPrincipal,
  allowedRoles: readonly SessionRole[],
) {
  const [member] = await db
    .select()
    .from(houseMembers)
    .where(
      and(
        eq(houseMembers.sessionId, sessionId),
        eq(houseMembers.principalId, principalKey(principal)),
      ),
    )
    .limit(1);

  // Do not reveal whether a session exists to a principal who is not an
  // active member of it.
  if (!member || member.status !== "active") {
    throw new AppError("NOT_FOUND", "House session not found.", 404);
  }

  if (!allowedRoles.includes(member.role)) {
    throw new AppError("FORBIDDEN", "You do not have permission to perform this action.", 403);
  }

  return member;
}
