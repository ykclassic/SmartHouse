import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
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

async function requireRecentOwner(sessionId: string) {
  const owner = await getRecentOwnerAuthorizationContext();
  assertRecentAuthentication(owner.authenticatedAt);
  await requireSessionRole(sessionId, owner.principal, ["owner"]);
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
  await requireRecentOwner(sessionId);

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

export type ListedSessionCredential = {
  id: string;
  role: SessionAccessRole;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  status: "active" | "expired" | "revoked";
};

/**
 * Lists metadata only. Credential hashes and raw bearer values are never
 * returned to the owner UI.
 */
export async function listSessionAccessCredentials(
  sessionId: string,
): Promise<ListedSessionCredential[]> {
  await requireRecentOwner(sessionId);

  const rows = await db
    .select({
      id: sessionCredentials.id,
      role: sessionCredentials.credentialType,
      createdAt: sessionCredentials.createdAt,
      expiresAt: sessionCredentials.expiresAt,
      revokedAt: sessionCredentials.revokedAt,
      memberRole: houseMembers.role,
      memberStatus: houseMembers.status,
    })
    .from(sessionCredentials)
    .innerJoin(
      houseMembers,
      and(
        eq(sessionCredentials.sessionId, houseMembers.sessionId),
        eq(sessionCredentials.memberId, houseMembers.id),
      ),
    )
    .where(eq(sessionCredentials.sessionId, sessionId))
    .orderBy(desc(sessionCredentials.createdAt));

  const now = Date.now();
  const accessRows = rows.filter(
    (row): row is typeof row & { role: SessionAccessRole } =>
      (row.role === "controller" || row.role === "display") && row.memberRole === row.role,
  );

  return accessRows.map(({ memberRole: _memberRole, memberStatus, ...row }) => ({
    ...row,
    status: row.revokedAt || memberStatus === "revoked"
      ? "revoked" as const
      : row.expiresAt.getTime() <= now
        ? "expired" as const
        : "active" as const,
  }));
}
