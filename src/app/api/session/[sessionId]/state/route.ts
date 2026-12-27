import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { houseSessions } from "@/db/schema";
import { toErrorResponse } from "@/lib/errors";
import { isSameOriginRequest } from "@/lib/http/origin";
import { mutationSchema } from "@/lib/validation/house-state";
import { resolveSessionCredential } from "@/services/credential.service";
import { updateHouseState } from "@/services/house-state.service";

type RouteContext = { params: Promise<{ sessionId: string }> };

async function getAuthorizedController(sessionId: string) {
  const jar = await cookies();
  const credential = jar.get(`sh_controller_${sessionId}`)?.value;
  const principal = credential ? await resolveSessionCredential(credential) : null;
  if (!principal || principal.sessionId !== sessionId || principal.role !== "controller" || principal.credentialType !== "controller") {
    return null;
  }
  return principal;
}

type ControllerStateSource = Pick<
  typeof houseSessions.$inferSelect,
  | "sessionId"
  | "timeOfDay"
  | "frontDoorLocked"
  | "frontDoorOpen"
  | "garageDoorOpen"
  | "porchLightOn"
  | "livingRoomLightOn"
  | "livingRoomBrightness"
  | "livingRoomFanOn"
  | "bedroomLightOn"
  | "bedroomCurtainsOpen"
  | "kitchenLightOn"
  | "acTemp"
  | "securityAlarmArmed"
  | "stateVersion"
  | "updatedAt"
>;

function toControllerState(state: ControllerStateSource) {
  return {
    sessionId: state.sessionId,
    timeOfDay: state.timeOfDay,
    frontDoorLocked: state.frontDoorLocked,
    frontDoorOpen: state.frontDoorOpen,
    garageDoorOpen: state.garageDoorOpen,
    porchLightOn: state.porchLightOn,
    livingRoomLightOn: state.livingRoomLightOn,
    livingRoomBrightness: state.livingRoomBrightness,
    livingRoomFanOn: state.livingRoomFanOn,
    bedroomLightOn: state.bedroomLightOn,
    bedroomCurtainsOpen: state.bedroomCurtainsOpen,
    kitchenLightOn: state.kitchenLightOn,
    acTemp: state.acTemp,
    securityAlarmArmed: state.securityAlarmArmed,
    stateVersion: state.stateVersion,
    updatedAt: state.updatedAt,
  };
}

export async function GET(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, { status: 400 });
  }

  if (!await getAuthorizedController(sessionId)) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "An authorized controller session is required." } }, { status: 401 });
  }

  const [state] = await db.select({
    sessionId: houseSessions.sessionId,
    timeOfDay: houseSessions.timeOfDay,
    frontDoorLocked: houseSessions.frontDoorLocked,
    frontDoorOpen: houseSessions.frontDoorOpen,
    garageDoorOpen: houseSessions.garageDoorOpen,
    porchLightOn: houseSessions.porchLightOn,
    livingRoomLightOn: houseSessions.livingRoomLightOn,
    livingRoomBrightness: houseSessions.livingRoomBrightness,
    livingRoomFanOn: houseSessions.livingRoomFanOn,
    bedroomLightOn: houseSessions.bedroomLightOn,
    bedroomCurtainsOpen: houseSessions.bedroomCurtainsOpen,
    kitchenLightOn: houseSessions.kitchenLightOn,
    acTemp: houseSessions.acTemp,
    securityAlarmArmed: houseSessions.securityAlarmArmed,
    stateVersion: houseSessions.stateVersion,
    updatedAt: houseSessions.updatedAt,
  }).from(houseSessions)
    .where(eq(houseSessions.sessionId, sessionId)).limit(1);
  if (!state) return NextResponse.json({ error: { code: "NOT_FOUND", message: "House session not found." } }, { status: 404 });

  return NextResponse.json({ state: toControllerState(state) }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "Cross-origin requests are not allowed." } }, { status: 403 });
  }

  const { sessionId } = await context.params;
  if (!z.string().uuid().safeParse(sessionId).success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid session identifier." } }, { status: 400 });
  }

  if (!await getAuthorizedController(sessionId)) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "An authorized controller session is required." } }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "A valid JSON body is required." } }, { status: 400 }); }
  const parsed = mutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid house-state mutation." } }, { status: 400 });
  }

  try {
    const state = await updateHouseState(sessionId, parsed.data.expectedVersion, parsed.data.changes);
    return NextResponse.json({ state: toControllerState(state) }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
