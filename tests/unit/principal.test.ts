import { describe, expect, it } from "vitest";
import { principalKey } from "@/lib/auth/principal";
import { getAuthenticationProvider } from "@/lib/auth/provider";

describe("authenticated principal key", () => {
  it("keeps protected authentication disabled until a provider is configured", () => {
    expect(() => getAuthenticationProvider()).toThrow("AUTH_PROVIDER_NOT_CONFIGURED");
  });

  it("separates equal subjects from different issuers", () => {
    expect(principalKey({ issuer: "issuer-a", subject: "user-1" }))
      .not.toBe(principalKey({ issuer: "issuer-b", subject: "user-1" }));
  });

  it("preserves opaque claim values without trimming", () => {
    expect(principalKey({ issuer: "issuer", subject: "user" }))
      .not.toBe(principalKey({ issuer: " issuer", subject: "user" }));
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
