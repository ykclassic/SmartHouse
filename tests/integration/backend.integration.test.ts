// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../helpers/test-db";

const { getRecentOwnerAuthorizationContext } = vi.hoisted(() => ({
  getRecentOwnerAuthorizationContext: vi.fn(),
}));

vi.mock("@/db", async () => {
  const { db } = await import("../helpers/test-db");
  return { db };
});

vi.mock("@/lib/auth/owner-auth.service", () => ({
  getRecentOwnerAuthorizationContext,
}));

import { houseMembers, sessionCredentials } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { principalKey, type AuthenticatedPrincipal } from "@/lib/auth/principal";
import type { OwnerAuthorizationContext } from "@/lib/auth/owner-context";
import { createDoorbellEvent } from "@/services/event.service";
import { updateHouseState } from "@/services/house-state.service";
import { applyHousePreset } from "@/services/preset.service";
import { createHouseSession, getOrCreateOwnerHouseSession } from "@/services/session.service";
import { requireSessionRole } from "@/services/authorization.service";
import {
  issueSessionCredential,
  resolveSessionCredential,
  revokeSessionCredential,
} from "@/services/credential.service";
import { db } from "../helpers/test-db";

const integration = process.env.DATABASE_URL ? describe : describe.skip;

integration("backend PostgreSQL integration and security contract", () => {
  let owner: AuthenticatedPrincipal;
  let ownerContext: OwnerAuthorizationContext;
  let sessionId: string;

  beforeAll(async () => {
    await pool.query("SELECT 1");
  });

  beforeEach(async () => {
    owner = {
      issuer: "https://identity.example.test",
      subject: `owner-${randomUUID()}`,
    };
    ownerContext = { principal: owner, authenticatedAt: new Date() };
    vi.mocked(getRecentOwnerAuthorizationContext).mockResolvedValue(ownerContext);
    const session = await createHouseSession(owner);
    sessionId = session.sessionId;
  });

  afterEach(async () => {
    if (sessionId) {
      await pool.query("DELETE FROM house_sessions WHERE session_id = $1", [sessionId]);
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  async function addMember(role: "controller" | "display", subject = randomUUID()) {
    const [member] = await db
      .insert(houseMembers)
      .values({
        sessionId,
        principalId: JSON.stringify([owner.issuer, subject]),
        role,
      })
      .returning();
    return member;
  }

  it("creates an owner membership and namespaces identities by issuer", async () => {
    const ownerMember = await requireSessionRole(sessionId, owner, ["owner"]);
    expect(ownerMember.role).toBe("owner");

    const sameSubjectDifferentIssuer = {
      issuer: "https://different-issuer.example.test",
      subject: owner.subject,
    };

    await expect(
      requireSessionRole(sessionId, sameSubjectDifferentIssuer, ["owner"]),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("enforces role allow-lists and immediately blocks revoked memberships", async () => {
    const controller = await addMember("controller");

    await expect(
      requireSessionRole(sessionId, {
        issuer: owner.issuer,
        subject: JSON.parse(controller.principalId)[1],
      }, ["display"]),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await db
      .update(houseMembers)
      .set({ status: "revoked" })
      .where(eq(houseMembers.id, controller.id));

    await expect(
      requireSessionRole(sessionId, {
        issuer: owner.issuer,
        subject: JSON.parse(controller.principalId)[1],
      }, ["controller"]),
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("issues hashed role-scoped credentials and enforces expiry and revocation", async () => {
    const controller = await addMember("controller");
    const issued = await issueSessionCredential(
      sessionId,
      controller.id,
      "controller",
      new Date(Date.now() + 60 * 60 * 1000),
    );

    expect(issued.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = await pool.query(
      "SELECT credential_hash FROM session_credentials WHERE id = $1",
      [issued.id],
    );
    expect(stored.rows[0].credential_hash).toHaveLength(64);
    expect(stored.rows[0].credential_hash).not.toBe(issued.token);

    const resolved = await resolveSessionCredential(issued.token);
    expect(resolved).toMatchObject({
      sessionId,
      memberId: controller.id,
      role: "controller",
      credentialType: "controller",
    });

    expect(await revokeSessionCredential(sessionId, issued.id)).toBe(true);
    expect(await resolveSessionCredential(issued.token)).toBeNull();
    expect(await revokeSessionCredential(sessionId, issued.id)).toBe(false);

    const expiring = await issueSessionCredential(
      sessionId,
      controller.id,
      "controller",
      new Date(Date.now() + 60 * 60 * 1000),
    );
    await db
      .update(sessionCredentials)
      .set({ expiresAt: new Date(Date.now() - 1_000) })
      .where(eq(sessionCredentials.id, expiring.id));
    expect(await resolveSessionCredential(expiring.token)).toBeNull();
  });

  it("rejects mismatched roles, non-owner issuance and expired credentials", async () => {
    const controller = await addMember("controller");
    const controllerPrincipal = {
      issuer: owner.issuer,
      subject: JSON.parse(controller.principalId)[1],
    };

    await expect(
      issueSessionCredential(
        sessionId,
        controller.id,
        "display",
        new Date(Date.now() + 60_000),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    vi.mocked(getRecentOwnerAuthorizationContext).mockResolvedValue({
      principal: controllerPrincipal,
      authenticatedAt: new Date(),
    });
    await expect(
      issueSessionCredential(
        sessionId,
        controller.id,
        "controller",
        new Date(Date.now() + 60_000),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.mocked(getRecentOwnerAuthorizationContext).mockResolvedValue(ownerContext);

    await expect(
      issueSessionCredential(
        sessionId,
        controller.id,
        "controller",
        new Date(Date.now() - 1_000),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("rejects stale owner sessions for credential issuance and revocation", async () => {
    const controller = await addMember("controller");
    const staleOwner = {
      principal: owner,
      authenticatedAt: new Date(Date.now() - 6 * 60 * 1000),
    };
    vi.mocked(getRecentOwnerAuthorizationContext).mockResolvedValue(staleOwner);
    await expect(
      issueSessionCredential(
        sessionId,
        controller.id,
        "controller",
        new Date(Date.now() + 60 * 1000),
      ),
    ).rejects.toMatchObject({ code: "REAUTHENTICATION_REQUIRED", status: 401 });

    vi.mocked(getRecentOwnerAuthorizationContext).mockResolvedValue(ownerContext);
    const issued = await issueSessionCredential(
      sessionId,
      controller.id,
      "controller",
      new Date(Date.now() + 60 * 1000),
    );
    vi.mocked(getRecentOwnerAuthorizationContext).mockResolvedValue(staleOwner);
    await expect(
      revokeSessionCredential(sessionId, issued.id),
    ).rejects.toMatchObject({ code: "REAUTHENTICATION_REQUIRED", status: 401 });
  });

  it("makes doorbell retries idempotent under the session-scoped key", async () => {
    const key = `doorbell-${randomUUID()}`;
    const first = await createDoorbellEvent(sessionId, key);
    const retry = await createDoorbellEvent(sessionId, key);

    expect(first.duplicate).toBe(false);
    expect(retry.duplicate).toBe(true);
    expect(retry.event.id).toBe(first.event.id);

    const count = await pool.query(
      "SELECT count(*)::int AS count FROM house_events WHERE session_id = $1 AND idempotency_key = $2",
      [sessionId, key],
    );
    expect(count.rows[0].count).toBe(1);
  });

  it("applies front-door interlocks and rejects stale state versions", async () => {
    const opened = await updateHouseState(sessionId, 0, { frontDoorOpen: true });
    expect(opened.frontDoorOpen).toBe(true);
    expect(opened.frontDoorLocked).toBe(false);
    expect(opened.stateVersion).toBe(1);

    const locked = await updateHouseState(sessionId, 1, { frontDoorLocked: true });
    expect(locked.frontDoorOpen).toBe(false);
    expect(locked.frontDoorLocked).toBe(true);
    expect(locked.stateVersion).toBe(2);

    await expect(
      updateHouseState(sessionId, 1, { porchLightOn: true }),
    ).rejects.toMatchObject({ code: "STATE_VERSION_CONFLICT", status: 409 });
  });

  it("allows only one concurrent mutation for a given expected version", async () => {
    const results = await Promise.allSettled([
      updateHouseState(sessionId, 0, { porchLightOn: true }),
      updateHouseState(sessionId, 0, { kitchenLightOn: true }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status).toBe("rejected");
    if (rejected?.status === "rejected") {
      expect(rejected.reason).toBeInstanceOf(AppError);
      expect(rejected.reason.code).toBe("STATE_VERSION_CONFLICT");
    }
  });

  it("waits on a PostgreSQL row lock before committing a versioned mutation", async () => {
    const blocker = await pool.connect();
    await blocker.query("BEGIN");
    await blocker.query(
      "SELECT session_id FROM house_sessions WHERE session_id = $1 FOR UPDATE",
      [sessionId],
    );

    const mutation = updateHouseState(sessionId, 0, { porchLightOn: true });
    const deadline = Date.now() + 5_000;
    let observedLockWait = false;

    try {
      while (Date.now() < deadline) {
        const result = await pool.query(
          `SELECT count(*)::int AS count
           FROM pg_stat_activity
           WHERE pid <> pg_backend_pid()
             AND wait_event_type = 'Lock'
             AND query ILIKE '%FOR UPDATE%'`,
        );
        if (result.rows[0].count > 0) {
          observedLockWait = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }

      expect(observedLockWait).toBe(true);
    } finally {
      await blocker.query("ROLLBACK");
      blocker.release();
    }

    const updated = await mutation;
    expect(updated.stateVersion).toBe(1);
    expect(updated.porchLightOn).toBe(true);
  });

  it("creates one first house and owner membership across duplicate onboarding requests", async () => {
    const newOwner = {
      issuer: "https://identity.example.test",
      subject: `new-owner-${randomUUID()}`,
    };
    const ownerKey = principalKey(newOwner);

    try {
      const first = await getOrCreateOwnerHouseSession(newOwner);
      const retry = await getOrCreateOwnerHouseSession(newOwner);

      expect(first.created).toBe(true);
      expect(retry.created).toBe(false);
      expect(retry.session.sessionId).toBe(first.session.sessionId);

      const rows = await pool.query(
        "SELECT s.session_id, m.role, m.status FROM house_sessions s JOIN house_members m ON m.session_id = s.session_id WHERE s.owner_id = $1 AND m.principal_id = $1",
        [ownerKey],
      );
      expect(rows.rows).toHaveLength(1);
      expect(rows.rows[0]).toMatchObject({ session_id: first.session.sessionId, role: "owner", status: "active" });
    } finally {
      await pool.query("DELETE FROM house_sessions WHERE owner_id = $1", [ownerKey]);
    }
  });

  it("serializes simultaneous first-house creation for the same verified principal", async () => {
    const newOwner = {
      issuer: "https://identity.example.test",
      subject: `concurrent-owner-${randomUUID()}`,
    };
    const ownerKey = principalKey(newOwner);

    try {
      const results = await Promise.all(
        Array.from({ length: 6 }, () => getOrCreateOwnerHouseSession(newOwner)),
      );
      const sessionIds = new Set(results.map((result) => result.session.sessionId));
      expect(sessionIds.size).toBe(1);
      expect(results.filter((result) => result.created)).toHaveLength(1);

      const counts = await pool.query(
        "SELECT count(*)::int AS houses FROM house_sessions WHERE owner_id = $1",
        [ownerKey],
      );
      expect(counts.rows[0].houses).toBe(1);
    } finally {
      await pool.query("DELETE FROM house_sessions WHERE owner_id = $1", [ownerKey]);
    }
  });

  it("isolates houses between owners and denies cross-tenant owner access", async () => {
    const ownerA = { issuer: owner.issuer, subject: `tenant-a-${randomUUID()}` };
    const ownerB = { issuer: owner.issuer, subject: `tenant-b-${randomUUID()}` };
    const keyA = principalKey(ownerA);
    const keyB = principalKey(ownerB);

    try {
      const houseA = await getOrCreateOwnerHouseSession(ownerA);
      const houseB = await getOrCreateOwnerHouseSession(ownerB);
      expect(houseA.session.sessionId).not.toBe(houseB.session.sessionId);

      await expect(
        requireSessionRole(houseA.session.sessionId, ownerB, ["owner"]),
      ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
      await expect(
        requireSessionRole(houseB.session.sessionId, ownerA, ["owner"]),
      ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
      await expect(
        requireSessionRole(houseA.session.sessionId, ownerA, ["owner"]),
      ).resolves.toMatchObject({ role: "owner", status: "active" });
    } finally {
      await pool.query("DELETE FROM house_sessions WHERE owner_id = ANY($1::text[])", [[keyA, keyB]]);
    }
  });

  it("applies a preset atomically as one state-version increment", async () => {
    const updated = await applyHousePreset(sessionId, 0, "AWAY_MODE");
    expect(updated.stateVersion).toBe(1);
    expect(updated.frontDoorLocked).toBe(true);
    expect(updated.frontDoorOpen).toBe(false);
    expect(updated.securityAlarmArmed).toBe(true);
  });
});
