import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";
import { readNeonAuthConfig } from "./config";

const config = readNeonAuthConfig();

/** Shared server-side Neon Auth client; keep cached session data short. */
export const auth = createNeonAuth({
  baseUrl: config.baseUrl,
  cookies: { secret: config.cookieSecret, sessionDataTtl: 30 },
});
