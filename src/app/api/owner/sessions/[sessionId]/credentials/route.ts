import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/http/origin";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import {
  createSessionAccessCredential,
  listSessionAccessCredentials,
} from "@/services/session-access.service";

const requestSchema = z.object({
  role: z.enum(["controller", "display"]),
  expiresInHours: z.number().int().min(1).max(720).default(168),
}).strict();

type RouteContext = { params: Promise<{ sessionId: string }> };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);
  }

  try {
    const credentials = await listSessionAccessCredentials(sessionId);
    return json({ credentials });
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, 403);
  }
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: { code: "VALIDATION_ERROR", message: "Invalid credential request." } }, 400);
  }

  try {
    const expiresAt = new Date(Date.now() + parsed.data.expiresInHours * 60 * 60 * 1000);
    const credential = await createSessionAccessCredential(sessionId, parsed.data.role, expiresAt);
    return json(credential, 201);
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}
