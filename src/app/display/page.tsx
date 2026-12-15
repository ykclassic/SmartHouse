import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { readNeonAuthConfig } from "@/lib/auth/config";
import { principalFromVerifiedNeonAuthUser } from "@/lib/auth/principal";
import { getOrCreateOwnerHouseSession } from "@/services/session.service";
import { HouseWorkspace } from "@/components/house/house-workspace";
import type { HouseViewState } from "@/lib/house/types";

export const dynamic = "force-dynamic";

export default async function DisplayPage() {
  const { data, error } = await auth.getSession();
  if (error || !data?.session || !data.user) redirect("/auth/sign-in");

  const principal = principalFromVerifiedNeonAuthUser(
    data.user.id,
    data.user.emailVerified,
    readNeonAuthConfig().issuer,
  );
  if (!principal) {
    redirect(`/auth/verify-email?email=${encodeURIComponent(data.user.email)}`);
  }

  const { session } = await getOrCreateOwnerHouseSession(principal);
  const initialState: HouseViewState = {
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

  return <HouseWorkspace initialState={initialState} readOnly showScene title="3D house display" />;
}
