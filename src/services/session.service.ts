import { and, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { AppError } from "@/lib/errors";
import { houseMembers, houseSessions } from "@/db/schema";
import { principalKey, type AuthenticatedPrincipal } from "@/lib/auth/principal";

/**
 * Create the first house for a verified owner, or return the existing house.
 *
 * A transaction-scoped advisory lock serializes concurrent first-login requests
 * for the same issuer-scoped principal. The lock and both inserts share one
 * PostgreSQL transaction, so a partial owner/session record cannot commit.
 */
export async function getOrCreateOwnerHouseSession(principal: AuthenticatedPrincipal) {
  const ownerKey = principalKey(principal);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${ownerKey}, 0))`);

    const [existingSession] = await tx
      .select()
      .from(houseSessions)
      .where(eq(houseSessions.ownerId, ownerKey))
      .limit(1);

    if (existingSession) {
      const [membership] = await tx
        .select()
        .from(houseMembers)
        .where(and(
          eq(houseMembers.sessionId, existingSession.sessionId),
          eq(houseMembers.principalId, ownerKey),
        ))
        .limit(1);

      if (membership && (membership.role !== "owner" || membership.status !== "active")) {
        throw new AppError("FORBIDDEN", "Owner membership is not active.", 403);
      }

      if (!membership) {
        await tx.insert(houseMembers).values({
          sessionId: existingSession.sessionId,
          principalId: ownerKey,
          role: "owner",
        });
      }

      return { session: existingSession, created: false };
    }

    const [session] = await tx
      .insert(houseSessions)
      .values({ ownerId: ownerKey })
      .returning();

    await tx.insert(houseMembers).values({
      sessionId: session.sessionId,
      principalId: ownerKey,
      role: "owner",
    });

    return { session, created: true };
  });
}

export async function createHouseSession(principal: AuthenticatedPrincipal) {
  const ownerKey = principalKey(principal);

  return db.transaction(async (tx) => {
    const [session] = await tx
      .insert(houseSessions)
      .values({ ownerId: ownerKey })
      .returning();

    await tx.insert(houseMembers).values({
      sessionId: session.sessionId,
      principalId: ownerKey,
      role: "owner",
    });

    return session;
  });
}
