import { boolean, check, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timeOfDay } from "./enums";

export const houseSessions = pgTable(
  "house_sessions",
  {
    sessionId: uuid("session_id").defaultRandom().primaryKey(),
    ownerId: text("owner_id").notNull(),
    timeOfDay: timeOfDay("time_of_day").notNull().default("day"),
    frontDoorLocked: boolean("front_door_locked").notNull().default(true),
    frontDoorOpen: boolean("front_door_open").notNull().default(false),
    garageDoorOpen: boolean("garage_door_open").notNull().default(false),
    porchLightOn: boolean("porch_light_on").notNull().default(false),
    livingRoomLightOn: boolean("living_room_light_on").notNull().default(false),
    livingRoomBrightness: integer("living_room_brightness_milli").notNull().default(1000),
    livingRoomFanOn: boolean("living_room_fan_on").notNull().default(false),
    bedroomLightOn: boolean("bedroom_light_on").notNull().default(false),
    bedroomCurtainsOpen: boolean("bedroom_curtains_open").notNull().default(true),
    kitchenLightOn: boolean("kitchen_light_on").notNull().default(false),
    acTemp: integer("ac_temp_celsius").notNull().default(23),
    securityAlarmArmed: boolean("security_alarm_armed").notNull().default(false),
    stateVersion: integer("state_version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "house_sessions_brightness_range",
      sql`${table.livingRoomBrightness} BETWEEN 200 AND 2500`,
    ),
    check(
      "house_sessions_ac_temp_range",
      sql`${table.acTemp} BETWEEN 16 AND 30`,
    ),
    check(
      "house_sessions_state_version_nonnegative",
      sql`${table.stateVersion} >= 0`,
    ),
    check(
      "house_sessions_front_door_interlock",
      sql`NOT (${table.frontDoorOpen} AND ${table.frontDoorLocked})`,
    ),
  ],
);
