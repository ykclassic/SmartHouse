import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { readNeonAuthConfig } from "@/lib/auth/config";
import { principalFromVerifiedNeonAuthUser } from "@/lib/auth/principal";
import { AppError, toErrorResponse } from "@/lib/errors";
import { getOrCreateOwnerHouseSession } from "@/services/session.service";
import { requireSessionRole } from "@/services/authorization.service";
import { updateHouseState } from "@/services/house-state.service";
import { applyHousePreset } from "@/services/preset.service";
import { mutationSchema, presetSchema } from "@/lib/validation/house-state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function requireVerifiedOwnerHouse() {
  const { data, error } = await auth.getSession();
  if (error || !data?.session || !data.user) {
    throw new AppError("UNAUTHENTICATED", "Sign in is required.", 401);
  }

  const principal = principalFromVerifiedNeonAuthUser(
    data.user.id,
    data.user.emailVerified,
    readNeonAuthConfig().issuer,
  );
  if (!principal) {
    throw new AppError("FORBIDDEN", "Verify your email before accessing your house.", 403);
  }

  const { session } = await getOrCreateOwnerHouseSession(principal);
  await requireSessionRole(session.sessionId, principal, ["owner"]);
  return session;
}

function toHouseView(session: Awaited<ReturnType<typeof requireVerifiedOwnerHouse>>) {
  return {
    sessionId: session.sessionId,
    timeOfDay: session.timeOfDay,
    frontDoorLocked: session.frontDoorLocked,
    frontDoorOpen: session.frontDoorOpen,
    garageDoorOpen: session.garageDoorOpen,
    porchLightOn: session.porchLightOn,
    livingRoomLightOn: session.livingRoomLightOn,
    livingRoomBrightness: session.livingRoomBrightness / 1000,
    livingRoomFanOn: session.livingRoomFanOn,
    bedroomLightOn: session.bedroomLightOn,
    bedroomCurtainsOpen: session.bedroomCurtainsOpen,
    kitchenLightOn: session.kitchenLightOn,
    acTemp: session.acTemp,
    securityAlarmArmed: session.securityAlarmArmed,
    stateVersion: session.stateVersion,
    updatedAt: session.updatedAt.toISOString(),
  };
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "A valid JSON request body is required.", 400);
  }
}

function errorResponse(error: unknown) {
  const result = toErrorResponse(error);
  return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  try {
    const session = await requireVerifiedOwnerHouse();
    return NextResponse.json({ house: toHouseView(session) }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireVerifiedOwnerHouse();
    const parsed = mutationSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "The house update is invalid.", 400, {
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const updated = await updateHouseState(
      session.sessionId,
      parsed.data.expectedVersion,
      parsed.data.changes,
    );
    return NextResponse.json({ house: toHouseView(updated) }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireVerifiedOwnerHouse();
    const parsed = presetSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "The requested house preset is invalid.", 400, {
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const updated = await applyHousePreset(
      session.sessionId,
      parsed.data.expectedVersion,
      parsed.data.preset,
    );
    return NextResponse.json({ house: toHouseView(updated) }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
