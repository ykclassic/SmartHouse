import { describe, expect, it } from "vitest";
import {
  validateOwnerEmail,
  validateOwnerPassword,
  validateVerificationCode,
} from "@/lib/auth/account-setup-validation";

describe("owner account setup validation", () => {
  it("normalizes valid email addresses and rejects invalid ones", () => {
    expect(validateOwnerEmail(" owner@example.com ")).toBe("owner@example.com");
    expect(validateOwnerEmail("not-an-email")).toBeNull();
    expect(validateOwnerEmail("x".repeat(321) + "@example.com")).toBeNull();
  });

  it("accepts numeric verification codes in the supported input range", () => {
    expect(validateVerificationCode("123456")).toBe("123456");
    expect(validateVerificationCode("12")).toBeNull();
    expect(validateVerificationCode("12ab56")).toBeNull();
    expect(validateVerificationCode("1234567890123")).toBeNull();
  });

  it("requires a 12–128 character password", () => {
    expect(validateOwnerPassword("correct-horse-battery")).toBe("correct-horse-battery");
    expect(validateOwnerPassword("short")).toBeNull();
    expect(validateOwnerPassword("x".repeat(129))).toBeNull();
  });
});
