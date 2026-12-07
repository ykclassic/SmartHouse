import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { isSameOriginRequest } from "@/lib/http/origin";
import { sealDisplayHouseQueries } from "@/services/display-query.server";
import { getRealtimeBrowserUrl } from "@/services/realtime.server";

const credentialSchema = z.object({ credential: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
type RouteContext = { params: Promise<{ sessionId: string }> };
const credentialCookie = (sessionId: string) => `sh_display_${sessionId}`;
const cursorCookie = (sessionId: string) => `sh_display_since_${sessionId}`;
const cookiePath = (sessionId: string) => `/api/realtime/display/${sessionId}`;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}

function validSessionId(value: string) {
  return z.string().uuid().safeParse(value).success;
}

function cookieOptions(sessionId: string) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: cookiePath(sessionId),
  };
}

/** Exchange a one-time display bearer for path-scoped HttpOnly cookies. */
export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, 403);
  const { sessionId } = await context.params;
  if (!validSessionId(sessionId)) return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);

  let body: unknown;
  try { body = await request.json(); }
  catch { return json({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, 400); }
  const parsed = credentialSchema.safeParse(body);
  if (!parsed.success) return json({ error: { code: "VALIDATION_ERROR", message: "A valid display credential is required." } }, 400);

  try {
    const connectedSince = new Date();
    const sealedQueries = await sealDisplayHouseQueries(sessionId, parsed.data.credential, connectedSince);
    const realtimeUrl = getRealtimeBrowserUrl();
    const jar = await cookies();
    jar.set(credentialCookie(sessionId), parsed.data.credential, cookieOptions(sessionId));
    jar.set(cursorCookie(sessionId), connectedSince.toISOString(), cookieOptions(sessionId));
    return json({ ...sealedQueries, realtimeUrl });
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}

/** Renew both capabilities without changing the original event cursor. */
export async function GET(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!validSessionId(sessionId)) return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);

  try {
    const jar = await cookies();
    const credential = jar.get(credentialCookie(sessionId))?.value;
    const cursor = jar.get(cursorCookie(sessionId))?.value;
    const connectedSince = cursor ? new Date(cursor) : null;
    if (!credential || !connectedSince || !Number.isFinite(connectedSince.getTime())) {
      return json({ error: { code: "UNAUTHENTICATED", message: "Display session is not connected." } }, 401);
    }

    const sealedQueries = await sealDisplayHouseQueries(sessionId, credential, connectedSince);
    return json({ ...sealedQueries, realtimeUrl: getRealtimeBrowserUrl() });
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}

/** Clear the local display credential and event cursor. Owner revocation is separate. */
export async function DELETE(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!validSessionId(sessionId)) return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);

  const jar = await cookies();
  jar.set(credentialCookie(sessionId), "", { ...cookieOptions(sessionId), maxAge: 0 });
  jar.set(cursorCookie(sessionId), "", { ...cookieOptions(sessionId), maxAge: 0 });
  return json({ disconnected: true });
}
