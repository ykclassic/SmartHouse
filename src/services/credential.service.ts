import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { houseMembers, sessionCredentials } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { getRecentOwnerAuthorizationContext } from "@/lib/auth/owner-auth.service";
import { assertRecentAuthentication } from "@/lib/auth/owner-context";
import { requireSessionRole } from "./authorization.service";

export type ShareCredentialType = "controller" | "display";

function hashCredential(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Issues a one-time-display bearer secret for the current authenticated owner.
 * Only the SHA-256 digest is persisted; the raw value is returned once.
 */
export async function issueSessionCredential(
  sessionId: string,
  memberId: string,
  credentialType: ShareCredentialType,
  expiresAt: Date,
) {
  const owner = await getRecentOwnerAuthorizationContext();
  assertRecentAuthentication(owner.authenticatedAt);
  await requireSessionRole(sessionId, owner.principal, ["owner"]);

  if (!(expiresAt instanceof Date) || !Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) {
    throw new AppError("VALIDATION_ERROR", "Credential expiry must be a future date.", 400);
  }

  const [member] = await db
    .select()
    .from(houseMembers)
    .where(
      and(
        eq(houseMembers.id, memberId),
        eq(houseMembers.sessionId, sessionId),
      ),
    )
    .limit(1);

  if (!member || member.status !== "active" || member.role !== credentialType) {
    throw new AppError("FORBIDDEN", "Credential type does not match an active session member.", 403);
  }

  const token = randomBytes(32).toString("base64url");
  const [credential] = await db
    .insert(sessionCredentials)
    .values({
      sessionId,
      memberId,
      credentialHash: hashCredential(token),
      credentialType,
      expiresAt,
    })
    .returning({
      id: sessionCredentials.id,
      expiresAt: sessionCredentials.expiresAt,
    });

  return { ...credential, token };
}

/**
 * Resolves a bearer secret only while its credential and membership are active.
 * Callers must not log or persist the raw token.
 */
export async function resolveSessionCredential(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

  const [result] = await db
    .select({
      sessionId: sessionCredentials.sessionId,
      memberId: houseMembers.id,
      principalId: houseMembers.principalId,
      role: houseMembers.role,
      credentialType: sessionCredentials.credentialType,
    })
    .from(sessionCredentials)
    .innerJoin(
      houseMembers,
      and(
        eq(sessionCredentials.sessionId, houseMembers.sessionId),
        eq(sessionCredentials.memberId, houseMembers.id),
      ),
    )
    .where(
      and(
        eq(sessionCredentials.credentialHash, hashCredential(token)),
        isNull(sessionCredentials.revokedAt),
        gt(sessionCredentials.expiresAt, new Date()),
        eq(houseMembers.status, "active"),
      ),
    )
    .limit(1);

  if (!result || result.role !== result.credentialType) return null;
  return result;
}

/** Revocation is owner-only, recent-authentication-gated, and session-scoped. */
export async function revokeSessionCredential(
  sessionId: string,
  credentialId: string,
) {
  const owner = await getRecentOwnerAuthorizationContext();
  assertRecentAuthentication(owner.authenticatedAt);
  await requireSessionRole(sessionId, owner.principal, ["owner"]);

  const [revoked] = await db
    .update(sessionCredentials)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessionCredentials.id, credentialId),
        eq(sessionCredentials.sessionId, sessionId),
        isNull(sessionCredentials.revokedAt),
      ),
    )
    .returning({ id: sessionCredentials.id });

  return Boolean(revoked);
}
