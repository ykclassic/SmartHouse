import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { houseSessions } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { resolveSessionCredential } from "@/services/credential.service";
import { getRealtimeServer } from "@/services/realtime.server";

/**
 * The session identifier is only a query parameter, never an authentication
 * factor. A currently valid display credential is required before sealing.
 */
export async function sealDisplayHouseQuery(sessionId: string, credential: string) {
  const principal = await resolveSessionCredential(credential);

  if (
    !principal ||
    principal.sessionId !== sessionId ||
    principal.role !== "display" ||
    principal.credentialType !== "display"
  ) {
    throw new AppError("UNAUTHENTICATED", "A valid display credential is required.", 401);
  }

  // The sealed capability contains this exact session-scoped, read-only query.
  // It is short-lived and is returned only to the credential holder.
  const query = db
    .select({
      session_id: houseSessions.sessionId,
      time_of_day: houseSessions.timeOfDay,
      front_door_locked: houseSessions.frontDoorLocked,
      front_door_open: houseSessions.frontDoorOpen,
      garage_door_open: houseSessions.garageDoorOpen,
      porch_light_on: houseSessions.porchLightOn,
      living_room_light_on: houseSessions.livingRoomLightOn,
      living_room_brightness_milli: houseSessions.livingRoomBrightness,
      living_room_fan_on: houseSessions.livingRoomFanOn,
      bedroom_light_on: houseSessions.bedroomLightOn,
      bedroom_curtains_open: houseSessions.bedroomCurtainsOpen,
      kitchen_light_on: houseSessions.kitchenLightOn,
      ac_temp_celsius: houseSessions.acTemp,
      security_alarm_armed: houseSessions.securityAlarmArmed,
      state_version: houseSessions.stateVersion,
      updated_at: houseSessions.updatedAt,
    })
    .from(houseSessions)
    .where(eq(houseSessions.sessionId, sessionId));

  return getRealtimeServer().seal({ query });
}
