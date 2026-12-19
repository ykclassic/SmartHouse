import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { isSameOriginRequest } from "@/lib/http/origin";
import { revokeSessionCredential } from "@/services/credential.service";

type RouteContext = { params: Promise<{ sessionId: string; credentialId: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, { status: 403 });
  }

  const { sessionId, credentialId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success || !z.string().uuid().safeParse(credentialId).success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid session or credential identifier." } }, { status: 400 });
  }

  try {
    const revoked = await revokeSessionCredential(sessionId, credentialId);
    return NextResponse.json({ revoked }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
