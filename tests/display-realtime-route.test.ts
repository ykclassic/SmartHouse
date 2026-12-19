import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  cookieGet: vi.fn(),
  cookieSet: vi.fn(),
  sealDisplayHouseQueries: vi.fn(),
  getRealtimeBrowserUrl: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mocks.cookieGet,
    set: mocks.cookieSet,
  })),
}));
vi.mock("@/services/display-query.server", () => ({
  sealDisplayHouseQueries: mocks.sealDisplayHouseQueries,
}));
vi.mock("@/services/realtime.server", () => ({
  getRealtimeBrowserUrl: mocks.getRealtimeBrowserUrl,
}));

import {
  DELETE,
  GET,
  POST,
} from "@/app/api/realtime/display/[sessionId]/route";

const sessionId = "3a2e2ef2-82a6-4b22-9a44-7b1e21b61a10";
const token = "a".repeat(43);
const connectedSince = "2026-12-19T10:00:00.000Z";
const context = { params: Promise.resolve({ sessionId }) };

describe("display realtime credential lifecycle route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cookieGet.mockImplementation((name: string) => {
      if (name === `sh_display_${sessionId}`) return { value: token };
      if (name === `sh_display_since_${sessionId}`) return { value: connectedSince };
      return undefined;
    });
    mocks.sealDisplayHouseQueries.mockResolvedValue({
      stateQuery: { sealed: "state" },
      eventsQuery: { sealed: "events" },
    });
    mocks.getRealtimeBrowserUrl.mockReturnValue("https://realtime.example.test/");
  });

  it("renews both sealed queries using the original server-held event cursor", async () => {
    const response = await GET(
      new Request(`https://app.example.test/api/realtime/display/${sessionId}`),
      context,
    );

    expect(response.status).toBe(200);
    expect(mocks.cookieGet).toHaveBeenCalledWith(`sh_display_${sessionId}`);
    expect(mocks.cookieGet).toHaveBeenCalledWith(`sh_display_since_${sessionId}`);
    expect(mocks.sealDisplayHouseQueries).toHaveBeenCalledWith(
      sessionId,
      token,
      new Date(connectedSince),
    );
    expect(await response.json()).toEqual({
      stateQuery: { sealed: "state" },
      eventsQuery: { sealed: "events" },
      realtimeUrl: "https://realtime.example.test/",
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("rejects renewal when the display cookie is absent", async () => {
    mocks.cookieGet.mockReturnValue(undefined);

    const response = await GET(
      new Request(`https://app.example.test/api/realtime/display/${sessionId}`),
      context,
    );

    expect(response.status).toBe(401);
    expect(mocks.sealDisplayHouseQueries).not.toHaveBeenCalled();
  });

  it("propagates expiry or revocation denial from the credential resolver", async () => {
    mocks.sealDisplayHouseQueries.mockRejectedValue(
      new AppError("UNAUTHENTICATED", "A valid display credential is required.", 401),
    );

    const response = await GET(
      new Request(`https://app.example.test/api/realtime/display/${sessionId}`),
      context,
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
  });

  it("exchanges a valid display token for a session cookie and fixed cursor", async () => {
    const response = await POST(
      new Request(`https://app.example.test/api/realtime/display/${sessionId}`, {
        method: "POST",
        headers: {
          origin: "https://app.example.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({ credential: token }),
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(mocks.sealDisplayHouseQueries).toHaveBeenCalledWith(
      sessionId,
      token,
      expect.any(Date),
    );
    expect(mocks.cookieSet).toHaveBeenCalledTimes(2);
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      `sh_display_${sessionId}`,
      token,
      expect.objectContaining({
        httpOnly: true,
        sameSite: "strict",
        path: `/api/realtime/display/${sessionId}`,
      }),
    );
  });

  it("clears local display cookies on disconnect", async () => {
    const response = await DELETE(
      new Request(`https://app.example.test/api/realtime/display/${sessionId}`, {
        method: "DELETE",
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(mocks.cookieSet).toHaveBeenCalledTimes(2);
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      `sh_display_${sessionId}`,
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      `sh_display_since_${sessionId}`,
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
  });
});
