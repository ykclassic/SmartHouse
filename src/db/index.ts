import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import WebSocket from "ws";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for database access.");

// Neon uses WebSockets for the node-postgres-compatible Pool driver.
neonConfig.webSocketConstructor = WebSocket;
const globalForDb = globalThis as typeof globalThis & { neonPool?: Pool };
const pool = globalForDb.neonPool ?? new Pool({ connectionString: databaseUrl, max: 5 });
if (process.env.NODE_ENV !== "production") globalForDb.neonPool = pool;

export const db = drizzle(pool, { schema });
