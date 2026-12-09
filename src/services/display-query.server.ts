import "server-only";

import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { houseEvents, houseSessions } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { resolveSessionCredential } from "@/services/credential.service";
import { getRealtimeServer } from "@/services/realtime.server";

/**
 * The session identifier is a query parameter, never an authentication factor.
 * The same session-scoped credential is checked before either query is sealed.
 */
export async function sealDisplayHouseQueries(
  sessionId: string,
  credential: string,
  connectedSince: Date,
) {
  const principal = await resolveSessionCredential(credential);
  if (
    !principal ||
    principal.sessionId !== sessionId ||
    principal.role !== "display" ||
    principal.credentialType !== "display"
  ) {
    throw new AppError("UNAUTHENTICATED", "A valid display credential is required.", 401);
  }

  if (!(connectedSince instanceof Date) || !Number.isFinite(connectedSince.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Display connection cursor is invalid.", 400);
  }

  const stateQuery = db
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

  // A fixed server-issued cursor makes the event query deterministic. The
  // cursor is held in an HttpOnly cookie and reused during query renewal.
  const eventsQuery = db
    .select({
      id: houseEvents.id,
      event_type: houseEvents.eventType,
      payload: houseEvents.payload,
      idempotency_key: houseEvents.idempotencyKey,
      created_at: houseEvents.createdAt,
    })
    .from(houseEvents)
     .where(and(
      // Session filtering is mandatory because Neon Realtime does not enforce
      // PostgreSQL RLS on live queries.
      eq(houseEvents.sessionId, sessionId),
      gte(houseEvents.createdAt, connectedSince),
    ))
    // Keep a rolling window of the newest events. An ascending query with a
    // fixed LIMIT would eventually freeze at its first 1,000 rows and stop
    // delivering later events to long-lived displays.
    .orderBy(desc(houseEvents.createdAt), desc(houseEvents.id))
    .limit(1000);

  const realtime = getRealtimeServer();
  const [sealedStateQuery, sealedEventsQuery] = await Promise.all([
    realtime.seal({ query: stateQuery }),
    realtime.seal({ query: eventsQuery }),
  ]);

  return { stateQuery: sealedStateQuery, eventsQuery: sealedEventsQuery };
}


/**
 * Issue a session-scoped, read-only state query to an authenticated controller.
 * This lets the remote receive changes made by other authorized controllers
 * without granting it access to event history or display-only capabilities.
 */
export async function sealControllerHouseStateQuery(
  sessionId: string,
  credential: string,
) {
  const principal = await resolveSessionCredential(credential);
  if (
    !principal ||
    principal.sessionId !== sessionId ||
    principal.role !== "controller" ||
    principal.credentialType !== "controller"
  ) {
    throw new AppError("UNAUTHENTICATED", "A valid controller credential is required.", 401);
  }

  const stateQuery = db
    .select({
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
    })
    .from(houseSessions)
    .where(eq(houseSessions.sessionId, sessionId));

  const sealedStateQuery = await getRealtimeServer().seal({ query: stateQuery });
  return { stateQuery: sealedStateQuery };
}
