import { describe, expect, it } from "vitest";
import { readNeonAuthConfig } from "@/lib/auth/config";

const secret = "test-only-neon-auth-cookie-secret-32-chars";
const authUrl = "https://auth.example.test/smarthouse_dev/auth";

describe("Neon Auth configuration", () => {
  it("preserves and normalizes the database-scoped Neon Auth URL", () => {
    expect(readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: `${authUrl}/`,
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toEqual({
      baseUrl: authUrl,
      issuer: authUrl,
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
      NEON_AUTH_BASE_URL: authUrl,
      NEON_AUTH_COOKIE_SECRET: "too-short",
    } as NodeJS.ProcessEnv)).toThrow("at least 32 characters");
  });

  it("rejects HTTP in production", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: "http://localhost:3000/smarthouse_dev/auth",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toThrow("must use HTTPS");
  });

  it("rejects URLs without the database-scoped auth path", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: "https://auth.example.test",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toThrow("database-scoped /auth path");
  });

  it("rejects credentials, query strings, and fragments", () => {
    expect(() => readNeonAuthConfig({
      NODE_ENV: "production",
      NEON_AUTH_BASE_URL: "https://user:pass@auth.example.test/smarthouse_dev/auth?x=1",
      NEON_AUTH_COOKIE_SECRET: secret,
    } as NodeJS.ProcessEnv)).toThrow("must not contain credentials");
  });
});
