import { describe, expect, it } from "vitest";
import { shouldAcceptStateVersion } from "@/lib/realtime/state-version";

describe("Realtime state version guard", () => {
  it("accepts the initial snapshot", () => {
    expect(shouldAcceptStateVersion(undefined, 0)).toBe(true);
  });

  it("accepts equal and newer versions", () => {
    expect(shouldAcceptStateVersion(4, 4)).toBe(true);
    expect(shouldAcceptStateVersion(4, 5)).toBe(true);
  });

  it("rejects stale versions", () => {
    expect(shouldAcceptStateVersion(5, 4)).toBe(false);
    expect(shouldAcceptStateVersion(100, 2)).toBe(false);
  });

  it("rejects malformed incoming versions", () => {
    expect(shouldAcceptStateVersion(4, "not-a-version")).toBe(false);
    expect(shouldAcceptStateVersion(4, Number.NaN)).toBe(false);
  });

  it("allows an explicit empty snapshot to clear state", () => {
    expect(shouldAcceptStateVersion(4, undefined)).toBe(true);
  });
});
