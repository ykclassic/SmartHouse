import { z } from "zod";

export const statePatchSchema = z.object({
  frontDoorLocked: z.boolean().optional(),
  frontDoorOpen: z.boolean().optional(),
  garageDoorOpen: z.boolean().optional(),
  porchLightOn: z.boolean().optional(),
  livingRoomLightOn: z.boolean().optional(),
  livingRoomBrightness: z.number().min(0.2).max(2.5).optional(),
  livingRoomFanOn: z.boolean().optional(),
  bedroomLightOn: z.boolean().optional(),
  bedroomCurtainsOpen: z.boolean().optional(),
  kitchenLightOn: z.boolean().optional(),
  acTemp: z.number().int().min(16).max(30).optional(),
  securityAlarmArmed: z.boolean().optional(),
  timeOfDay: z.enum(["day", "night"]).optional(),
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  "At least one state field is required.",
);

export const mutationSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  changes: statePatchSchema,
}).strict();

export const presetSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  preset: z.enum(["AWAY_MODE", "MOVIE_NIGHT", "MORNING_WAKE"]),
}).strict();

export const doorbellSchema = z.object({
  idempotencyKey: z.string().min(16).max(128),
});

export type StatePatch = z.infer<typeof statePatchSchema>;
