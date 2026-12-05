import {pgEnum} from "drizzle-orm/pg-core";
export const memberRole=pgEnum("member_role",["owner","controller","display"]);
export const memberStatus=pgEnum("member_status",["active","revoked"]);
export const credentialType=pgEnum("credential_type",["controller","display"]);
export const timeOfDay=pgEnum("time_of_day",["day","night"]);