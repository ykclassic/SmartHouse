import { describe, expect, it } from "vitest";
import { isRegistrationRequestPath } from "@/lib/auth/route-policy";

describe("Neon Auth route policy", () => {
  it("blocks the registration endpoint and nested registration methods", () => {
    expect(isRegistrationRequestPath("/api/auth/sign-up")).toBe(true);
    expect(isRegistrationRequestPath("/api/auth/sign-up/email")).toBe(true);
    expect(isRegistrationRequestPath("/api/auth/sign-up/username")).toBe(true);
  });

  it("allows sign-in, sign-out, and unrelated routes", () => {
    expect(isRegistrationRequestPath("/api/auth/sign-in/email")).toBe(false);
    expect(isRegistrationRequestPath("/api/auth/sign-out")).toBe(false);
    expect(isRegistrationRequestPath("/api/auth/session")).toBe(false);
    expect(isRegistrationRequestPath("/api/auth/sign-up-extra")).toBe(false);
  });
});
