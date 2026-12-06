import { NextResponse } from "next/server";

export function GET() {
  const authConfigured = Boolean(
    process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET,
  );
  return NextResponse.json({
    status: "ok",
    service: "smarthouse",
    database: "not_checked",
    authentication: authConfigured ? "configured_not_verified" : "not_configured",
  });
}
