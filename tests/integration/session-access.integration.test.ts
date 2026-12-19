// @vitest-environment node
import { randomUUID, createHash } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../helpers/test-db";

const { getRecentOwnerAuthorizationContext, cookieGet } = vi.hoisted(() => ({
  getRecentOwnerAuthorizationContext: vi.fn(),
  cookieGet: vi.fn(),
}));

vi.mock("@/db", async () => {
  const { db } = await import("../helpers/test-db");
  return { db };
});
vi.mock("@/lib/auth/owner-auth.service", () => ({ getRecentOwnerAuthorizationContext }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: cookieGet })),
}));

import type { AuthenticatedPrincipal } from "@/lib/auth/principal";
import { createHouseSession } from "@/services/session.service";
import {
  GET as getControllerState,
  PATCH as patchControllerState,
} from "@/app/api/session/[sessionId]/state/route";
import { POST as applyControllerPreset } from "@/app/api/session/[sessionId]/presets/route";
import {
  resolveSessionCredential,
  revokeSessionCredential,
} from "@/services/credential.service";
import {
  createSessionAccessCredential,
  listSessionAccessCredentials,
} from "@/services/session-access.service";

const integration = process.env.DATABASE_URL ? describe : describe.skip;

integration("session access credential lifecycle", () => {
  let owner: AuthenticatedPrincipal;
  let sessionId: string;

  beforeEach(async () => {
    owner = { issuer: "https://identity.example.test", subject: `owner-${randomUUID()}` };
    cookieGet.mockReset();
    getRecentOwnerAuthorizationContext.mockResolvedValue({
      principal: owner,
      authenticatedAt: new Date(),
    });
    const session = await createHouseSession(owner);
    sessionId = session.sessionId;
  });

  afterEach(async () => {
    if (sessionId) await pool.query("DELETE FROM house_sessions WHERE session_id = $1", [sessionId]);
  });

  afterAll(async () => {
    await pool.end();
  });

  it.each(["controller", "display"] as const)("creates a hashed, session-scoped %s credential", async (role) => {
    const issued = await createSessionAccessCredential(
      sessionId,
      role,
      new Date(Date.now() + 60 * 60 * 1000),
    );

    expect(issued.role).toBe(role);
    expect(issued.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = await pool.query(
      "SELECT credential_hash FROM session_credentials WHERE id = $1",
      [issued.id],
    );
    expect(stored.rows[0].credential_hash).toBe(createHash("sha256").update(issued.token).digest("hex"));
    expect(stored.rows[0].credential_hash).not.toBe(issued.token);
    await expect(resolveSessionCredential(issued.token)).resolves.toMatchObject({
      sessionId,
      memberId: issued.memberId,
      role,
      credentialType: role,
    });
  });

  it("lists credential metadata and reflects revocation without exposing token material", async () => {
    const issued = await createSessionAccessCredential(
      sessionId,
      "controller",
      new Date(Date.now() + 60 * 60 * 1000),
    );

    await expect(listSessionAccessCredentials(sessionId)).resolves.toMatchObject([
      { id: issued.id, role: "controller", status: "active" },
    ]);

    await expect(revokeSessionCredential(sessionId, issued.id)).resolves.toBe(true);
    await expect(resolveSessionCredential(issued.token)).resolves.toBeNull();
    await expect(listSessionAccessCredentials(sessionId)).resolves.toMatchObject([
      { id: issued.id, role: "controller", status: "revoked" },
    ]);

    const listed = await listSessionAccessCredentials(sessionId);
    expect(listed[0]).not.toHaveProperty("token");
    expect(listed[0]).not.toHaveProperty("credentialHash");
  });

  it("rejects an expired credential and reports its inventory status", async () => {
    const issued = await createSessionAccessCredential(
      sessionId,
      "display",
      new Date(Date.now() + 60 * 60 * 1000),
    );

    await expect(resolveSessionCredential(issued.token)).resolves.toMatchObject({
      sessionId,
      role: "display",
      credentialType: "display",
    });

    // Expire only this test's isolated credential row; no wall-clock sleep is needed.
    await pool.query(
      "UPDATE session_credentials SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1",
      [issued.id],
    );

    await expect(resolveSessionCredential(issued.token)).resolves.toBeNull();
    await expect(listSessionAccessCredentials(sessionId)).resolves.toMatchObject([
      { id: issued.id, role: "display", status: "expired" },
    ]);
  });

  it("returns controller state without exposing owner identity or internal metadata", async () => {
    const issued = await createSessionAccessCredential(
      sessionId,
      "controller",
      new Date(Date.now() + 60 * 60 * 1000),
    );
    cookieGet.mockImplementation((name: string) =>
      name === `sh_controller_${sessionId}` ? { value: issued.token } : undefined,
    );

    const response = await getControllerState(
      new Request(`https://smarthouse.test/api/session/${sessionId}/state`),
      { params: Promise.resolve({ sessionId }) },
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.state).toMatchObject({
      sessionId,
      frontDoorLocked: true,
      frontDoorOpen: false,
      livingRoomBrightness: 1000,
      stateVersion: 0,
    });
    expect(payload.state).not.toHaveProperty("ownerId");
    expect(payload.state).not.toHaveProperty("createdAt");
  });

  it("rejects a display credential at the controller state endpoint", async () => {
    const issued = await createSessionAccessCredential(
      sessionId,
      "display",
      new Date(Date.now() + 60 * 60 * 1000),
    );
    cookieGet.mockImplementation((name: string) =>
      name === `sh_controller_${sessionId}` ? { value: issued.token } : undefined,
    );

    const response = await getControllerState(
      new Request(`https://smarthouse.test/api/session/${sessionId}/state`),
      { params: Promise.resolve({ sessionId }) },
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
  });

  it("keeps owner identity out of controller mutation and preset responses", async () => {
    const issued = await createSessionAccessCredential(
      sessionId,
      "controller",
      new Date(Date.now() + 60 * 60 * 1000),
    );
    cookieGet.mockImplementation((name: string) =>
      name === `sh_controller_${sessionId}` ? { value: issued.token } : undefined,
    );
    const context = { params: Promise.resolve({ sessionId }) };

    const mutation = await patchControllerState(
      new Request(`https://smarthouse.test/api/session/${sessionId}/state`, {
        method: "PATCH",
        headers: {
          origin: "https://smarthouse.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: 0,
          changes: { livingRoomLightOn: true },
        }),
      }),
      context,
    );
    const mutationPayload = await mutation.json();
    expect(mutation.status).toBe(200);
    expect(mutationPayload.state).toMatchObject({
      sessionId,
      livingRoomLightOn: true,
      stateVersion: 1,
    });
    expect(mutationPayload.state).not.toHaveProperty("ownerId");

    const preset = await applyControllerPreset(
      new Request(`https://smarthouse.test/api/session/${sessionId}/presets`, {
        method: "POST",
        headers: {
          origin: "https://smarthouse.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: 1,
          preset: "MOVIE_NIGHT",
        }),
      }),
      context,
    );
    const presetPayload = await preset.json();
    expect(preset.status).toBe(200);
    expect(presetPayload.state).toMatchObject({
      sessionId,
      timeOfDay: "night",
      stateVersion: 2,
    });
    expect(presetPayload.state).not.toHaveProperty("ownerId");
  });

  it("requires a recently authenticated owner", async () => {
    getRecentOwnerAuthorizationContext.mockResolvedValue({
      principal: owner,
      authenticatedAt: new Date(Date.now() - 6 * 60 * 1000),
    });

    await expect(createSessionAccessCredential(
      sessionId,
      "display",
      new Date(Date.now() + 60 * 60 * 1000),
    )).rejects.toMatchObject({ code: "REAUTHENTICATION_REQUIRED", status: 401 });
  });

  it("rejects a non-owner principal", async () => {
    getRecentOwnerAuthorizationContext.mockResolvedValue({
      principal: { issuer: owner.issuer, subject: "not-the-owner" },
      authenticatedAt: new Date(),
    });

    await expect(createSessionAccessCredential(
      sessionId,
      "controller",
      new Date(Date.now() + 60 * 60 * 1000),
    )).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
