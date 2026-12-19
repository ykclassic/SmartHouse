import { createHash, randomBytes, randomUUID } from "node:crypto";
import { db } from "@/db";
import { houseMembers, sessionCredentials } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { assertRecentAuthentication } from "@/lib/auth/owner-context";
import { getRecentOwnerAuthorizationContext } from "@/lib/auth/owner-auth.service";
import { requireSessionRole } from "@/services/authorization.service";

export type SessionAccessRole = "controller" | "display";

function hashCredential(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Creates a role-specific membership and bearer credential atomically.
 * The raw 256-bit credential is returned once and is never persisted.
 */
export async function createSessionAccessCredential(
  sessionId: string,
  role: SessionAccessRole,
  expiresAt: Date,
) {
  const owner = await getRecentOwnerAuthorizationContext();
  assertRecentAuthentication(owner.authenticatedAt);
  await requireSessionRole(sessionId, owner.principal, ["owner"]);

  if (!(expiresAt instanceof Date) || !Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) {
    throw new AppError("VALIDATION_ERROR", "Credential expiry must be a future date.", 400);
  }

  const token = randomBytes(32).toString("base64url");
  const principalId = `session-credential:${randomUUID()}`;

  return db.transaction(async (tx) => {
    const [member] = await tx.insert(houseMembers).values({
      sessionId,
      principalId,
      role,
    }).returning({ id: houseMembers.id });

    const [credential] = await tx.insert(sessionCredentials).values({
      sessionId,
      memberId: member.id,
      credentialHash: hashCredential(token),
      credentialType: role,
      expiresAt,
    }).returning({
      id: sessionCredentials.id,
      expiresAt: sessionCredentials.expiresAt,
    });

    return { memberId: member.id, ...credential, role, token };
  });
}
