import { cookies } from "next/headers";
import { isSameOriginRequest } from "@/lib/http/origin";
import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { sealDisplayHouseQuery } from "@/services/display-query.server";
import { getRealtimeBrowserUrl } from "@/services/realtime.server";

const credentialSchema = z.object({
  credential: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
}).strict();

type RouteContext = { params: Promise<{ sessionId: string }> };

function cookieName(sessionId: string) {
  return `sh_display_${sessionId}`;
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

function sessionIdIsValid(value: string) {
  return z.string().uuid().safeParse(value).success;
}

/**
 * Exchange the one-time display bearer for an HttpOnly, path-scoped cookie.
 * The raw bearer is never returned in the response or placed in a URL.
 */
export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, { status: 403 });
  const { sessionId } = await context.params;
  if (!sessionIdIsValid(sessionId)) return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, 400);
  }

  const parsed = credentialSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: { code: "VALIDATION_ERROR", message: "A valid display credential is required." } }, 400);
  }

  try {
    const sealedQuery = await sealDisplayHouseQuery(sessionId, parsed.data.credential);
    const jar = await cookies();
    jar.set(cookieName(sessionId), parsed.data.credential, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: `/api/realtime/display/${sessionId}`,
    });

    return json({ sealedQuery, realtimeUrl: getRealtimeBrowserUrl() });
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}

/** Renew a short-lived sealed query using the HttpOnly credential cookie. */
export async function GET(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!sessionIdIsValid(sessionId)) return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);

  try {
    const jar = await cookies();
    const credential = jar.get(cookieName(sessionId))?.value;
    if (!credential) {
      return json({ error: { code: "UNAUTHENTICATED", message: "Display session is not connected." } }, 401);
    }

    const sealedQuery = await sealDisplayHouseQuery(sessionId, credential);
    return json({ sealedQuery, realtimeUrl: getRealtimeBrowserUrl() });
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}

/** Remove the browser's display credential; server-side revocation remains owner-controlled. */
export async function DELETE(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!sessionIdIsValid(sessionId)) return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);

  const jar = await cookies();
  jar.set(cookieName(sessionId), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: `/api/realtime/display/${sessionId}`,
    maxAge: 0,
  });
  return json({ disconnected: true });
}
