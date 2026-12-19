import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/errors";
import { sealControllerHouseStateQuery } from "@/services/display-query.server";
import { getRealtimeBrowserUrl } from "@/services/realtime.server";

type RouteContext = { params: Promise<{ sessionId: string }> };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

/**
 * Return a short-lived, read-only live query after revalidating the
 * controller's HttpOnly credential against PostgreSQL.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, 400);
  }

  try {
    const jar = await cookies();
    const credential = jar.get(`sh_controller_${sessionId}`)?.value;
    if (!credential) {
      return json({ error: { code: "UNAUTHENTICATED", message: "Controller session is not connected." } }, 401);
    }

    const sealedQuery = await sealControllerHouseStateQuery(sessionId, credential);
    return json({ ...sealedQuery, realtimeUrl: getRealtimeBrowserUrl() });
  } catch (error) {
    const response = toErrorResponse(error);
    return json(response.body, response.status);
  }
}
