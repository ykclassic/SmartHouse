import { describe, expect, it } from "vitest";
import { assertRecentAuthentication, OWNER_REAUTHENTICATION_WINDOW_MS } from "@/lib/auth/owner-context";

function expectReauthenticationRequired(action: () => void) {
  expect(action).toThrowError(
    expect.objectContaining({ code: "REAUTHENTICATION_REQUIRED" }),
  );
}

describe("owner recent-authentication policy", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");

  it("accepts a session created exactly at the five-minute boundary", () => {
    expect(() => assertRecentAuthentication(
      new Date(now.getTime() - OWNER_REAUTHENTICATION_WINDOW_MS), now,
    )).not.toThrow();
  });

  it("rejects an older session", () => {
    expectReauthenticationRequired(() => assertRecentAuthentication(
      new Date(now.getTime() - OWNER_REAUTHENTICATION_WINDOW_MS - 1), now,
    ));
  });

  it("rejects future or invalid timestamps", () => {
    expectReauthenticationRequired(() =>
      assertRecentAuthentication(new Date(now.getTime() + 1), now),
    );
    expectReauthenticationRequired(() =>
      assertRecentAuthentication(new Date(Number.NaN), now),
    );
  });
});
