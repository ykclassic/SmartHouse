import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveSessionCredential: vi.fn(),
  seal: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/services/credential.service", () => ({
  resolveSessionCredential: mocks.resolveSessionCredential,
}));
vi.mock("@/services/realtime.server", () => ({
  getRealtimeServer: () => ({ seal: mocks.seal }),
}));

import { sealDisplayHouseQueries } from "@/services/display-query.server";

const sessionId = "3a2e2ef2-82a6-4b22-9a44-7b1e21b61a10";
const token = "a".repeat(43);

describe("display live-query construction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveSessionCredential.mockResolvedValue({
      sessionId,
      role: "display",
      credentialType: "display",
    });
    mocks.seal.mockImplementation(async ({ query }: { query: { toSQL: () => { sql: string; params: unknown[] } } }) => ({
      sql: query.toSQL(),
    }));
  });

  it("uses a deterministic rolling window so new events remain observable", async () => {
    const cursor = new Date("2026-12-08T12:00:00.000Z");

    const result = await sealDisplayHouseQueries(sessionId, token, cursor);
    const events = result.eventsQuery as unknown as { sql: { sql: string; params: unknown[] } };
    const sql = events.sql.sql.toLowerCase();

    expect(sql).toContain('"house_events"."session_id"');
    expect(sql).toContain('"house_events"."created_at"');
    expect(sql).toContain('order by "house_events"."created_at" desc, "house_events"."id" desc');
    expect(sql).toContain("limit");
    expect(events.sql.params).toContain(sessionId);
    expect(events.sql.params).toContain(cursor.toISOString());
    expect(events.sql.params).toContain(1000);
  });

  it("rejects a controller credential before sealing display queries", async () => {
    mocks.resolveSessionCredential.mockResolvedValue({
      sessionId,
      role: "controller",
      credentialType: "controller",
    });

    await expect(
      sealDisplayHouseQueries(sessionId, token, new Date()),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(mocks.seal).not.toHaveBeenCalled();
  });
});
