import { describe, expect, it } from "vitest";
import { readNeonRealtimeConfig } from "@/lib/realtime/config";

const validEnv = {
  NODE_ENV: "test",
  DATABASE_URL:
    "postgresql://app:secret@ep-example.eu-central-1.aws.neon.tech/smarthouse_dev?sslmode=require",
  NEON_REALTIME_SECRET: "a".repeat(64),
  NEON_REALTIME_URL: "wss://realtime.neon.tech/v1/example",
};

describe("readNeonRealtimeConfig", () => {
  it("extracts the database name and returns server configuration", () => {
    expect(readNeonRealtimeConfig(validEnv)).toEqual({
      database: "smarthouse_dev",
      secret: "a".repeat(64),
      url: "wss://realtime.neon.tech/v1/example",
    });
  });

  it("rejects a missing Realtime secret", () => {
    expect(() =>
      readNeonRealtimeConfig({ ...validEnv, NEON_REALTIME_SECRET: "" }),
    ).toThrow("NEON_REALTIME_SECRET must contain at least 32 characters.");
  });

  it("rejects a missing Realtime endpoint", () => {
    expect(() =>
      readNeonRealtimeConfig({ ...validEnv, NEON_REALTIME_URL: "" }),
    ).toThrow("NEON_REALTIME_URL is required for Realtime.");
  });

  it("rejects non-PostgreSQL database URLs", () => {
    expect(() =>
      readNeonRealtimeConfig({
        ...validEnv,
        DATABASE_URL: "https://db.example.test/name",
      }),
    ).toThrow("DATABASE_URL must use PostgreSQL.");
  });

  it("rejects an endpoint using an insecure transport", () => {
    expect(() =>
      readNeonRealtimeConfig({
        ...validEnv,
        NEON_REALTIME_URL: "http://realtime.example.test",
      }),
    ).toThrow("NEON_REALTIME_URL must use HTTPS or secure WebSocket.");
  });

  it("rejects ambiguous database paths", () => {
    expect(() =>
      readNeonRealtimeConfig({
        ...validEnv,
        DATABASE_URL: "postgresql://app:secret@db.example.test/one/two",
      }),
    ).toThrow("DATABASE_URL must identify exactly one database.");
  });
});
