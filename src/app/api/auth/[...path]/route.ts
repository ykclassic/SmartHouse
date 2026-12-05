import { auth } from "@/lib/auth/server";
import { isRegistrationRequestPath } from "@/lib/auth/route-policy";

const handlers = auth.handler();

export const GET = handlers.GET;
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
export const PATCH = handlers.PATCH;

export async function POST(request: Request) {
  if (isRegistrationRequestPath(new URL(request.url).pathname)) {
    return Response.json(
      {
        error: {
          code: "SIGN_UP_DISABLED",
          message: "Self-service registration is disabled.",
        },
      },
      { status: 403 },
    );
  }

  return handlers.POST(request);
}
