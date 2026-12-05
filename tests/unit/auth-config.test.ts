import { describe, expect, it } from "vitest";
import { readNeonAuthConfig } from "@/lib/auth/config";

const secret = "test-only-neon-auth-cookie-secret-32-chars";

describe("Neon Auth configuration", () => {
  it("normalizes a valid HTTPS auth origin", () => {
    expect(readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: "https://auth.example.test/",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toEqual({
      baseUrl: "https://auth.example.test",
      issuer: "https://auth.example.test",
      cookieSecret: secret,
    });
  });

  it("rejects a missing auth URL", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "test",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toThrow("NEON_AUTH_BASE_URL is required");
  });

  it("rejects a short cookie secret", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "test",
      NEON_AUTH_BASE_URL: "https://auth.example.test",
      NEON_AUTH_COOKIE_SECRET: "too-short",
    } as NodeJS.ProcessEnv)).toThrow("at least 32 characters");
  });

  it("rejects HTTP in production", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: "http://localhost:3000",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toThrow("must use HTTPS");
  });

  it("rejects URL paths and credentials", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: "https://user:pass@auth.example.test/path",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toThrow("must be an origin");
  });
});
