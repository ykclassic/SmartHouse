import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/http/origin";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { createSessionAccessCredential } from "@/services/session-access.service";

const requestSchema = z.object({
  role: z.enum(["controller", "display"]),
  expiresInHours: z.number().int().min(1).max(720).default(168),
}).strict();

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, { status: 403 });
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, { status: 400 });
  }

  let body: unknown;
  try { body = await request.json(); }
  catch {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid credential request." } }, { status: 400 });
  }

  try {
    const expiresAt = new Date(Date.now() + parsed.data.expiresInHours * 60 * 60 * 1000);
    const credential = await createSessionAccessCredential(sessionId, parsed.data.role, expiresAt);
    return NextResponse.json(credential, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
