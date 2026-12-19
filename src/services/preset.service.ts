import { updateHouseState } from "./house-state.service";

const presets = {
  AWAY_MODE: {
    frontDoorLocked: true,
    frontDoorOpen: false,
    garageDoorOpen: false,
    livingRoomLightOn: false,
    bedroomLightOn: false,
    kitchenLightOn: false,
    livingRoomFanOn: false,
    porchLightOn: true,
    securityAlarmArmed: true,
  },
  MOVIE_NIGHT: {
    timeOfDay: "night" as const,
    bedroomCurtainsOpen: false,
    livingRoomLightOn: true,
    livingRoomBrightness: 0.35,
    kitchenLightOn: false,
  },
  MORNING_WAKE: {
    timeOfDay: "day" as const,
    securityAlarmArmed: false,
    bedroomCurtainsOpen: true,
    porchLightOn: false,
    livingRoomLightOn: false,
    bedroomLightOn: false,
    kitchenLightOn: false,
    acTemp: 23,
  },
};

export async function applyHousePreset(
  sessionId: string,
  version: number,
  preset: keyof typeof presets,
) {
  return updateHouseState(sessionId, version, presets[preset]);
}
