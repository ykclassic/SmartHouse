import "server-only";

import { createRealtime } from "@neon/realtime/server";
import { drizzleAdapter } from "@neon/realtime-drizzle";
import { readNeonRealtimeConfig } from "@/lib/realtime/config";

type RealtimeServer = ReturnType<typeof createRealtime>;

let realtimeServer: RealtimeServer | undefined;

/**
 * Lazily create the server-side capability issuer. The signing secret is never
 * read by a Client Component and is not required during next build.
 */
export function getRealtimeServer(): RealtimeServer {
  if (realtimeServer) return realtimeServer;

  const config = readNeonRealtimeConfig();
  realtimeServer = createRealtime({
    secret: config.secret,
    db: config.database,
    adapter: drizzleAdapter(),
  });

  return realtimeServer;
}

export function getRealtimeBrowserUrl(): string {
  return readNeonRealtimeConfig().url;
}
