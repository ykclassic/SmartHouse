// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "../helpers/test-db";

const getSession = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/server", () => ({
  auth: { getSession },
}));

vi.mock("@/lib/auth/config", () => ({
  readNeonAuthConfig: () => ({
    baseUrl: "https://identity.example.test/smarthouse/auth",
    issuer: "https://identity.example.test/smarthouse/auth",
    cookieSecret: "test-only-secret-that-is-long-enough-000000",
  }),
}));

vi.mock("@/db", async () => {
  const { db } = await import("../helpers/test-db");
  return { db };
});

import { GET, PATCH } from "@/app/api/owner/house/route";
import { principalKey } from "@/lib/auth/principal";

const integration = process.env.DATABASE_URL ? describe : describe.skip;

integration("owner house API integration", () => {
  let subject: string;
  let ownerKey: string;

  beforeAll(async () => {
    await pool.query("SELECT 1");
  });

  beforeEach(() => {
    subject = `api-owner-${randomUUID()}`;
    ownerKey = principalKey({
      issuer: "https://identity.example.test/smarthouse/auth",
      subject,
    });
    getSession.mockResolvedValue({
      data: {
        session: { id: randomUUID(), createdAt: new Date() },
        user: { id: subject, email: "owner@example.test", emailVerified: true },
      },
      error: null,
    });
  });

  afterEach(async () => {
    await pool.query("DELETE FROM house_sessions WHERE owner_id = $1", [ownerKey]);
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await pool.end();
  });

  it("returns the authenticated owner's persisted house without exposing owner identity", async () => {
    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.house).toMatchObject({
      frontDoorLocked: true,
      frontDoorOpen: false,
      livingRoomBrightness: 1,
      acTemp: 23,
      stateVersion: 0,
    });
    expect(payload.house).not.toHaveProperty("ownerId");
    expect(payload.house.sessionId).toBeTruthy();
  });

  it("persists versioned changes and rejects stale writes", async () => {
    const first = await GET();
    const initial = await first.json();
    const request = (expectedVersion: number, changes: Record<string, unknown>) =>
      new Request("https://smarthouse.test/api/owner/house", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion, changes }),
      });

    const updatedResponse = await PATCH(request(0, { livingRoomLightOn: true, livingRoomBrightness: 1.4 }));
    const updated = await updatedResponse.json();
    expect(updatedResponse.status).toBe(200);
    expect(updated.house).toMatchObject({
      sessionId: initial.house.sessionId,
      livingRoomLightOn: true,
      livingRoomBrightness: 1.4,
      stateVersion: 1,
    });

    const staleResponse = await PATCH(request(0, { porchLightOn: true }));
    const stale = await staleResponse.json();
    expect(staleResponse.status).toBe(409);
    expect(stale.error.code).toBe("STATE_VERSION_CONFLICT");
  });

  it("rejects client-supplied tenant identifiers and unknown state fields", async () => {
    const request = new Request("https://smarthouse.test/api/owner/house", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedVersion: 0,
        sessionId: randomUUID(),
        changes: { porchLightOn: true },
      }),
    });
    const response = await PATCH(request);
    expect(response.status).toBe(400);
  });

  it("fails closed for unverified accounts and does not provision a house", async () => {
    getSession.mockResolvedValue({
      data: {
        session: { id: randomUUID(), createdAt: new Date() },
        user: { id: subject, email: "owner@example.test", emailVerified: false },
      },
      error: null,
    });

    const response = await GET();
    expect(response.status).toBe(403);
    const count = await pool.query(
      "SELECT count(*)::int AS count FROM house_sessions WHERE owner_id = $1",
      [ownerKey],
    );
    expect(count.rows[0].count).toBe(0);
  });
});
