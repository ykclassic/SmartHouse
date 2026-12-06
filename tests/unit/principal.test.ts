import { describe, expect, it } from "vitest";
import { principalFromNeonAuthUser, principalFromVerifiedNeonAuthUser, principalKey } from "@/lib/auth/principal";

describe("authenticated principal key", () => {
  it("separates equal subjects from different issuers", () => {
    expect(principalKey({ issuer: "issuer-a", subject: "user-1" }))
      .not.toBe(principalKey({ issuer: "issuer-b", subject: "user-1" }));
  });

  it("preserves opaque claim values without trimming", () => {
    expect(principalKey({ issuer: "issuer", subject: "user" }))
      .not.toBe(principalKey({ issuer: " issuer", subject: "user" }));
  });

  it("rejects blank or oversized identity claims", () => {
    expect(() => principalKey({ issuer: " ", subject: "user-1" }))
      .toThrow("INVALID_AUTHENTICATED_PRINCIPAL");
    expect(() => principalKey({ issuer: "issuer", subject: "x".repeat(513) }))
      .toThrow("INVALID_AUTHENTICATED_PRINCIPAL");
  });

  it("rejects unverified identities from the owner onboarding principal", () => {
    expect(principalFromVerifiedNeonAuthUser("user-1", false, "https://auth.example.test")).toBeNull();
    expect(principalFromVerifiedNeonAuthUser("user-1", undefined, "https://auth.example.test")).toBeNull();
    expect(principalFromVerifiedNeonAuthUser("user-1", true, "https://auth.example.test"))
      .toEqual({ issuer: "https://auth.example.test", subject: "user-1" });
  });

  it("maps only the Neon Auth user ID, not email, into the principal", () => {
    expect(principalFromNeonAuthUser("neon-user-123", "https://auth.example.test"))
      .toEqual({ issuer: "https://auth.example.test", subject: "neon-user-123" });
    expect(principalFromNeonAuthUser(undefined, "https://auth.example.test")).toBeNull();
    expect(principalFromNeonAuthUser(" ", "https://auth.example.test")).toBeNull();
  });
});
