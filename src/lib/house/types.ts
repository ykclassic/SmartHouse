export type HouseViewState = {
  sessionId: string;
  timeOfDay: "day" | "night";
  frontDoorLocked: boolean;
  frontDoorOpen: boolean;
  garageDoorOpen: boolean;
  porchLightOn: boolean;
  livingRoomLightOn: boolean;
  livingRoomBrightness: number;
  livingRoomFanOn: boolean;
  bedroomLightOn: boolean;
  bedroomCurtainsOpen: boolean;
  kitchenLightOn: boolean;
  acTemp: number;
  securityAlarmArmed: boolean;
  stateVersion: number;
  updatedAt: string;
};
