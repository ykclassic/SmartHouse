import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  cookieGet: vi.fn(),
  cookieSet: vi.fn(),
  resolveSessionCredential: vi.fn(),
  sealControllerHouseStateQuery: vi.fn(),
  getRealtimeBrowserUrl: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: mocks.cookieGet, set: mocks.cookieSet })),
}));
vi.mock("@/services/credential.service", () => ({
  resolveSessionCredential: mocks.resolveSessionCredential,
}));
vi.mock("@/services/display-query.server", () => ({
  sealControllerHouseStateQuery: mocks.sealControllerHouseStateQuery,
}));
vi.mock("@/services/realtime.server", () => ({
  getRealtimeBrowserUrl: mocks.getRealtimeBrowserUrl,
}));

import { GET } from "@/app/api/session/[sessionId]/realtime/route";
import {
  POST as connectController,
  DELETE as disconnectController,
} from "@/app/api/session/[sessionId]/controller/route";

const sessionId = "3a2e2ef2-82a6-4b22-9a44-7b1e21b61a10";

describe("controller realtime capability route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cookieGet.mockReturnValue({ value: "a".repeat(43) });
    mocks.resolveSessionCredential.mockResolvedValue({
      sessionId,
      role: "controller",
      credentialType: "controller",
    });
    mocks.sealControllerHouseStateQuery.mockResolvedValue({
      stateQuery: { sealed: "session-scoped-query" },
    });
    mocks.getRealtimeBrowserUrl.mockReturnValue("https://realtime.example.test/");
  });

  it("rejects an invalid session identifier before reading credentials", async () => {
    const response = await GET(new Request("https://app.example.test/api/session/nope/realtime"), {
      params: Promise.resolve({ sessionId: "nope" }),
    });

    expect(response.status).toBe(400);
    expect(mocks.cookieGet).not.toHaveBeenCalled();
  });

  it("requires the session-scoped controller cookie", async () => {
    mocks.cookieGet.mockReturnValue(undefined);

    const response = await GET(new Request(`https://app.example.test/api/session/${sessionId}/realtime`), {
      params: Promise.resolve({ sessionId }),
    });

    expect(response.status).toBe(401);
    expect(mocks.sealControllerHouseStateQuery).not.toHaveBeenCalled();
  });

  it("returns a sealed state query only after validating the controller credential", async () => {
    const response = await GET(new Request(`https://app.example.test/api/session/${sessionId}/realtime`), {
      params: Promise.resolve({ sessionId }),
    });

    expect(response.status).toBe(200);
    expect(mocks.cookieGet).toHaveBeenCalledWith(`sh_controller_${sessionId}`);
    expect(mocks.sealControllerHouseStateQuery).toHaveBeenCalledWith(sessionId, "a".repeat(43));
    expect(await response.json()).toEqual({
      stateQuery: { sealed: "session-scoped-query" },
      realtimeUrl: "https://realtime.example.test/",
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("exchanges a valid controller credential for a path-scoped HttpOnly cookie", async () => {
    const token = "a".repeat(43);
    const response = await connectController(
      new Request(`https://app.example.test/api/session/${sessionId}/controller`, {
        method: "POST",
        headers: {
          origin: "https://app.example.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({ credential: token }),
      }),
      { params: Promise.resolve({ sessionId }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.resolveSessionCredential).toHaveBeenCalledWith(token);
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      `sh_controller_${sessionId}`,
      token,
      expect.objectContaining({
        httpOnly: true,
        sameSite: "strict",
        path: `/api/session/${sessionId}`,
      }),
    );
    expect(await response.json()).toEqual({ connected: true, role: "controller" });
  });

  it("rejects a display credential during controller exchange", async () => {
    mocks.resolveSessionCredential.mockResolvedValue({
      sessionId,
      role: "display",
      credentialType: "display",
    });

    const response = await connectController(
      new Request(`https://app.example.test/api/session/${sessionId}/controller`, {
        method: "POST",
        headers: {
          origin: "https://app.example.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({ credential: "a".repeat(43) }),
      }),
      { params: Promise.resolve({ sessionId }) },
    );

    expect(response.status).toBe(401);
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });

  it("clears the controller cookie on disconnect", async () => {
    const response = await disconnectController(
      new Request(`https://app.example.test/api/session/${sessionId}/controller`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ sessionId }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      `sh_controller_${sessionId}`,
      "",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "strict",
        path: `/api/session/${sessionId}`,
        maxAge: 0,
      }),
    );
  });

  it("rejects a revoked or expired credential when the database resolver denies it", async () => {
    mocks.sealControllerHouseStateQuery.mockRejectedValue(
      new AppError("UNAUTHENTICATED", "A valid controller credential is required.", 401),
    );

    const response = await GET(new Request(`https://app.example.test/api/session/${sessionId}/realtime`), {
      params: Promise.resolve({ sessionId }),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
  });
});
