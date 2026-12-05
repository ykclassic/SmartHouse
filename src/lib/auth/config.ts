export type NeonAuthConfig = Readonly<{ baseUrl: string; issuer: string; cookieSecret: string }>;

export function readNeonAuthConfig(env: NodeJS.ProcessEnv = process.env): NeonAuthConfig {
  const rawBaseUrl = env.NEON_AUTH_BASE_URL;
  const cookieSecret = env.NEON_AUTH_COOKIE_SECRET;
  if (!rawBaseUrl) throw new Error("NEON_AUTH_BASE_URL is required.");
  if (!cookieSecret || cookieSecret.length < 32) {
    throw new Error("NEON_AUTH_COOKIE_SECRET must contain at least 32 characters.");
  }

  let parsed: URL;
  try { parsed = new URL(rawBaseUrl); }
  catch { throw new Error("NEON_AUTH_BASE_URL must be an absolute URL."); }

  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  const allowLocalHttp = env.NODE_ENV !== "production" && parsed.protocol === "http:" && isLoopback;
  if (parsed.protocol !== "https:" && !allowLocalHttp) {
    throw new Error("NEON_AUTH_BASE_URL must use HTTPS outside local development.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("NEON_AUTH_BASE_URL must not contain credentials, query, or fragment.");
  }

  // Neon Auth URLs are database-scoped and must retain the /<database>/auth path.
  const normalizedPath = parsed.pathname.replace(/\\/+$/, "");
  if (!normalizedPath || normalizedPath === "/" || !normalizedPath.endsWith("/auth")) {
    throw new Error("NEON_AUTH_BASE_URL must include the database-scoped /auth path.");
  }

  const baseUrl = new URL(parsed.origin);
  baseUrl.pathname = normalizedPath;
  return { baseUrl: baseUrl.toString(), issuer: baseUrl.toString(), cookieSecret };
}
