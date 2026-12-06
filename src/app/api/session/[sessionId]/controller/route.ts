import { cookies } from "next/headers";
import { isSameOriginRequest } from "@/lib/http/origin";
import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSessionCredential } from "@/services/credential.service";

const bodySchema = z.object({ credential: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
type RouteContext = { params: Promise<{ sessionId: string }> };
const cookieName = (sessionId: string) => `sh_controller_${sessionId}`;
const cookiePath = (sessionId: string) => `/api/session/${sessionId}`;

function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, { status: 403 });
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) return response({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);
  let body: unknown;
  try { body = await request.json(); } catch { return response({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, 400); }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return response({ error: { code: "VALIDATION_ERROR", message: "A valid controller credential is required." } }, 400);

  const principal = await resolveSessionCredential(parsed.data.credential);
  if (!principal || principal.sessionId !== sessionId || principal.role !== "controller" || principal.credentialType !== "controller") {
    return response({ error: { code: "UNAUTHENTICATED", message: "A valid controller credential is required." } }, 401);
  }

  const jar = await cookies();
  jar.set(cookieName(sessionId), parsed.data.credential, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: cookiePath(sessionId),
  });
  return response({ connected: true, role: "controller" });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) return response({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);
  const jar = await cookies();
  jar.set(cookieName(sessionId), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: cookiePath(sessionId),
    maxAge: 0,
  });
  return response({ disconnected: true });
}
