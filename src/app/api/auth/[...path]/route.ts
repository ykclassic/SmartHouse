import { auth } from "@/lib/auth/server";
import {
  hasValidOwnerPasswordPayload,
  hasValidRegistrationPayload,
  isAllowedEmailRegistrationPath,
  isTestingSelfRegistrationEnabled,
  isPasswordMutationRequestPath,
  isRegistrationRequestPath,
} from "@/lib/auth/route-policy";

const handlers = auth.handler();
type AuthRouteContext = { params: Promise<{ path: string[] }> };

export const GET = handlers.GET;
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
export const PATCH = handlers.PATCH;

export async function POST(request: Request, context: AuthRouteContext) {
  const pathname = new URL(request.url).pathname;

  if (isRegistrationRequestPath(pathname)) {
    if (!isTestingSelfRegistrationEnabled()) {
      return Response.json(
        {
          error: {
            code: "TESTING_SIGN_UP_DISABLED",
            message: "Self-registration is available only in development and Preview environments.",
          },
        },
        { status: 403 },
      );
    }

    if (!isAllowedEmailRegistrationPath(pathname)) {
      return Response.json(
        {
          error: {
            code: "SIGN_UP_METHOD_NOT_ALLOWED",
            message: "Only email/password registration is available for testing.",
          },
        },
        { status: 403 },
      );
    }

    let payload: unknown;
    try {
      payload = await request.clone().json();
    } catch {
      return Response.json(
        {
          error: {
            code: "INVALID_REGISTRATION_PAYLOAD",
            message: "A valid account registration request is required.",
          },
        },
        { status: 400 },
      );
    }

    if (!hasValidRegistrationPayload(payload)) {
      return Response.json(
        {
          error: {
            code: "REGISTRATION_POLICY_VIOLATION",
            message: "Provide a valid name and email, and a password between 12 and 128 characters.",
          },
        },
        { status: 400 },
      );
    }
  }

  if (isPasswordMutationRequestPath(pathname)) {
    let payload: unknown;
    try {
      payload = await request.clone().json();
    } catch {
      return Response.json(
        {
          error: {
            code: "INVALID_PASSWORD_PAYLOAD",
            message: "A valid password request is required.",
          },
        },
        { status: 400 },
      );
    }

    if (!hasValidOwnerPasswordPayload(payload)) {
      return Response.json(
        {
          error: {
            code: "PASSWORD_POLICY_VIOLATION",
            message: "Passwords must contain between 12 and 128 characters.",
          },
        },
        { status: 400 },
      );
    }
  }

  return handlers.POST(request, context);
}
