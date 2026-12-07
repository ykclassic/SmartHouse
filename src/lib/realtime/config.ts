export type NeonRealtimeConfig = Readonly<{
  database: string;
  secret: string;
  url: string;
}>;

type RealtimeEnvironment = Pick<
  NodeJS.ProcessEnv,
  "DATABASE_URL" | "NEON_REALTIME_SECRET" | "NEON_REALTIME_URL"
>;

export function readNeonRealtimeConfig(
  env: RealtimeEnvironment = process.env,
): NeonRealtimeConfig {
  const databaseUrl = env.DATABASE_URL;
  const secret = env.NEON_REALTIME_SECRET;
  const url = env.NEON_REALTIME_URL;

  if (!databaseUrl) throw new Error("DATABASE_URL is required for Realtime.");
  if (!secret || secret.length < 32) {
    throw new Error("NEON_REALTIME_SECRET must contain at least 32 characters.");
  }
  if (!url) throw new Error("NEON_REALTIME_URL is required for Realtime.");

  let databaseConnection: URL;
  let realtimeEndpoint: URL;
  try {
    databaseConnection = new URL(databaseUrl);
    realtimeEndpoint = new URL(url);
  } catch {
    throw new Error("Realtime database and endpoint URLs must be absolute URLs.");
  }

  if (!["postgres:", "postgresql:"].includes(databaseConnection.protocol)) {
    throw new Error("DATABASE_URL must use PostgreSQL.");
  }
  if (!["wss:", "https:"].includes(realtimeEndpoint.protocol)) {
    throw new Error("NEON_REALTIME_URL must use HTTPS or secure WebSocket.");
  }
  if (realtimeEndpoint.username || realtimeEndpoint.password || realtimeEndpoint.hash) {
    throw new Error("NEON_REALTIME_URL must not contain credentials or a fragment.");
  }

  const database = decodeURIComponent(databaseConnection.pathname.slice(1));
  if (!database || database.includes("/")) {
    throw new Error("DATABASE_URL must identify exactly one database.");
  }

  return { database, secret, url: realtimeEndpoint.toString() };
}
