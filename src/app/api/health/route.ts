import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const authConfigured = Boolean(
    process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET,
  );

  try {
    await db.execute(sql`SELECT 1`);

    return NextResponse.json(
      {
        status: "ok",
        service: "smarthouse",
        database: "connected",
        authentication: authConfigured ? "configured_not_verified" : "not_configured",
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch {
    console.error("SmartHouse database health check failed.");

    return NextResponse.json(
      {
        status: "degraded",
        service: "smarthouse",
        database: "unavailable",
        authentication: authConfigured ? "configured_not_verified" : "not_configured",
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  }
}
