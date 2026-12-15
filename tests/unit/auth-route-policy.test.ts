import { describe, expect, it } from "vitest";
import {
  hasValidOwnerPasswordPayload,
  hasValidRegistrationPayload,
  isAllowedEmailRegistrationPath,
  isSelfRegistrationEnabled,
  isPasswordMutationRequestPath,
  isRegistrationRequestPath,
} from "@/lib/auth/route-policy";

describe("Neon Auth route policy", () => {
  it("allows testing registration in development, tests, and Preview", () => {
    expect(isSelfRegistrationEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isSelfRegistrationEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(isSelfRegistrationEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("allows production registration only with an exact explicit opt-in", () => {
    expect(isSelfRegistrationEnabled({
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      PUBLIC_SIGN_UP_ENABLED: "true",
    })).toBe(true);
    expect(isSelfRegistrationEnabled({
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      PUBLIC_SIGN_UP_ENABLED: "TRUE",
    })).toBe(false);
    expect(isSelfRegistrationEnabled({
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      PUBLIC_SIGN_UP_ENABLED: "1",
    })).toBe(false);
    expect(isSelfRegistrationEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
    expect(isSelfRegistrationEnabled({ NODE_ENV: "production", PUBLIC_SIGN_UP_ENABLED: "true" })).toBe(false);
    expect(isSelfRegistrationEnabled({})).toBe(false);
  });

  it("allows only the email/password registration endpoint", () => {
    expect(isRegistrationRequestPath("/api/auth/sign-up")).toBe(true);
    expect(isRegistrationRequestPath("/api/auth/sign-up/email")).toBe(true);
    expect(isRegistrationRequestPath("/api/auth/sign-up/username")).toBe(true);
    expect(isAllowedEmailRegistrationPath("/api/auth/sign-up/email")).toBe(true);
    expect(isAllowedEmailRegistrationPath("/api/auth/sign-up")).toBe(false);
    expect(isAllowedEmailRegistrationPath("/api/auth/sign-up/username")).toBe(false);
  });

  it("does not classify sign-in, sign-out, or unrelated routes as registration", () => {
    expect(isRegistrationRequestPath("/api/auth/sign-in/email")).toBe(false);
    expect(isRegistrationRequestPath("/api/auth/sign-out")).toBe(false);
    expect(isRegistrationRequestPath("/api/auth/session")).toBe(false);
    expect(isRegistrationRequestPath("/api/auth/sign-up-extra")).toBe(false);
  });

  it("validates registration name, email, and password at the server boundary", () => {
    expect(hasValidRegistrationPayload({
      name: "Test Owner",
      email: "owner@example.com",
      password: "correct-horse-battery",
    })).toBe(true);
    expect(hasValidRegistrationPayload({
      name: " ",
      email: "owner@example.com",
      password: "correct-horse-battery",
    })).toBe(false);
    expect(hasValidRegistrationPayload({
      name: "Test Owner",
      email: "not-an-email",
      password: "correct-horse-battery",
    })).toBe(false);
    expect(hasValidRegistrationPayload({
      name: "Test Owner",
      email: "owner@example.com",
      password: "short",
    })).toBe(false);
    expect(hasValidRegistrationPayload({
      name: "x".repeat(101),
      email: "owner@example.com",
      password: "correct-horse-battery",
    })).toBe(false);
    expect(hasValidRegistrationPayload(null)).toBe(false);
    expect(hasValidRegistrationPayload({
      name: "Test Owner",
      email: "owner@example.com",
      password: "correct-horse-battery",
      role: "owner",
    })).toBe(false);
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
