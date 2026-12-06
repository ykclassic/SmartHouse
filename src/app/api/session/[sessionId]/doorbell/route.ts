import { cookies } from "next/headers";
import { isSameOriginRequest } from "@/lib/http/origin";
import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { doorbellSchema } from "@/lib/validation/house-state";
import { resolveSessionCredential } from "@/services/credential.service";
import { createDoorbellEvent } from "@/services/event.service";

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, { status: 403 });
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, { status: 400 });
  }

  const jar = await cookies();
  const credential = jar.get(`sh_controller_${sessionId}`)?.value;
  const principal = credential ? await resolveSessionCredential(credential) : null;
  if (!principal || principal.sessionId !== sessionId || principal.role !== "controller" || principal.credentialType !== "controller") {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "An authorized controller session is required." } }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, { status: 400 }); }
  const parsed = doorbellSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid doorbell event request." } }, { status: 400 });
  }

  try {
    const result = await createDoorbellEvent(sessionId, parsed.data.idempotencyKey);
    return NextResponse.json(result, {
      status: result.duplicate ? 200 : 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
