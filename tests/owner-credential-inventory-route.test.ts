import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listSessionAccessCredentials: vi.fn(),
}));

vi.mock("@/services/session-access.service", () => ({
  createSessionAccessCredential: vi.fn(),
  listSessionAccessCredentials: mocks.listSessionAccessCredentials,
}));

import { GET } from "@/app/api/owner/sessions/[sessionId]/credentials/route";

const sessionId = "3a2e2ef2-82a6-4b22-9a44-7b1e21b61a10";

describe("owner credential inventory route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listSessionAccessCredentials.mockResolvedValue([
      {
        id: "8b7c6d5e-4f3a-4210-9876-123456789abc",
        role: "controller",
        createdAt: new Date("2026-12-08T10:00:00.000Z"),
        expiresAt: new Date("2026-12-09T10:00:00.000Z"),
        revokedAt: null,
        status: "active",
      },
    ]);
  });

  it("rejects malformed session identifiers", async () => {
    const response = await GET(
      new Request("https://app.example.test/api/owner/sessions/not-a-uuid/credentials"),
      { params: Promise.resolve({ sessionId: "not-a-uuid" }) },
    );

    expect(response.status).toBe(400);
    expect(mocks.listSessionAccessCredentials).not.toHaveBeenCalled();
  });

  it("returns session-scoped credential metadata without secret material", async () => {
    const response = await GET(
      new Request(`https://app.example.test/api/owner/sessions/${sessionId}/credentials`),
      { params: Promise.resolve({ sessionId }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.listSessionAccessCredentials).toHaveBeenCalledWith(sessionId);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const body = await response.json();
    expect(body.credentials).toHaveLength(1);
    expect(body.credentials[0]).toMatchObject({
      role: "controller",
      status: "active",
    });
    expect(body.credentials[0]).not.toHaveProperty("token");
    expect(body.credentials[0]).not.toHaveProperty("credentialHash");
  });

  it("maps owner authorization failures to a safe API response", async () => {
    mocks.listSessionAccessCredentials.mockRejectedValue(
      new Error("Owner authorization required."),
    );

    const response = await GET(
      new Request(`https://app.example.test/api/owner/sessions/${sessionId}/credentials`),
      { params: Promise.resolve({ sessionId }) },
    );

    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});
