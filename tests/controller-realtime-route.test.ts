import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  cookieGet: vi.fn(),
  sealControllerHouseStateQuery: vi.fn(),
  getRealtimeBrowserUrl: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: mocks.cookieGet })),
}));
vi.mock("@/services/display-query.server", () => ({
  sealControllerHouseStateQuery: mocks.sealControllerHouseStateQuery,
}));
vi.mock("@/services/realtime.server", () => ({
  getRealtimeBrowserUrl: mocks.getRealtimeBrowserUrl,
}));

import { GET } from "@/app/api/session/[sessionId]/realtime/route";

const sessionId = "3a2e2ef2-82a6-4b22-9a44-7b1e21b61a10";

describe("controller realtime capability route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cookieGet.mockReturnValue({ value: "a".repeat(43) });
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
