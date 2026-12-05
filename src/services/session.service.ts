import { db } from "@/db";
import { houseMembers, houseSessions } from "@/db/schema";
import { principalKey, type AuthenticatedPrincipal } from "@/lib/auth/principal";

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
