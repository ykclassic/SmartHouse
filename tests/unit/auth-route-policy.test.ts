import { describe, expect, it } from "vitest";
import {
  hasValidOwnerPasswordPayload,
  isPasswordMutationRequestPath,
  isRegistrationRequestPath,
} from "@/lib/auth/route-policy";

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

  it("identifies all password reset and change endpoints", () => {
    expect(isPasswordMutationRequestPath("/api/auth/reset-password")).toBe(true);
    expect(isPasswordMutationRequestPath("/api/auth/change-password")).toBe(true);
    expect(isPasswordMutationRequestPath("/api/auth/email-otp/reset-password")).toBe(true);
    expect(isPasswordMutationRequestPath("/api/auth/sign-in/email")).toBe(false);
  });

  it("enforces the password length policy for Better Auth and Email OTP payloads", () => {
    expect(hasValidOwnerPasswordPayload({ newPassword: "correct-horse-battery" })).toBe(true);
    expect(hasValidOwnerPasswordPayload({ password: "correct-horse-battery" })).toBe(true);
    expect(hasValidOwnerPasswordPayload({ newPassword: "short" })).toBe(false);
    expect(hasValidOwnerPasswordPayload({ password: "x".repeat(129) })).toBe(false);
    expect(hasValidOwnerPasswordPayload({ password: "correct-horse-battery", newPassword: "short" })).toBe(false);
    expect(hasValidOwnerPasswordPayload(null)).toBe(false);
    expect(hasValidOwnerPasswordPayload("not-json-object")).toBe(false);
  });
});
