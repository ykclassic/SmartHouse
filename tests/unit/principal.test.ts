import { describe, expect, it } from "vitest";
import { principalKey } from "@/lib/auth/principal";

describe("authenticated principal key", () => {
  it("separates equal subjects from different issuers", () => {
    expect(principalKey({ issuer: "issuer-a", subject: "user-1" }))
      .not.toBe(principalKey({ issuer: "issuer-b", subject: "user-1" }));
  });

  it("rejects blank or oversized identity claims", () => {
    expect(() => principalKey({ issuer: " ", subject: "user-1" })).toThrow(
      "INVALID_AUTHENTICATED_PRINCIPAL",
    );
    expect(() => principalKey({ issuer: "issuer", subject: "x".repeat(513) })).toThrow(
      "INVALID_AUTHENTICATED_PRINCIPAL",
    );
  });
});
