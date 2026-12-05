import {check,foreignKey,pgTable,text,timestamp,uuid,uniqueIndex} from "drizzle-orm/pg-core";
import {sql} from "drizzle-orm";
import {credentialType} from "./enums";
import {houseMembers} from "./house-members";
import {houseSessions} from "./house-sessions";
export const sessionCredentials=pgTable("session_credentials",{id:uuid("id").defaultRandom().primaryKey(),sessionId:uuid("session_id").notNull().references(()=>houseSessions.sessionId,{onDelete:"cascade"}),memberId:uuid("member_id").notNull(),credentialHash:text("credential_hash").notNull(),credentialType:credentialType("credential_type").notNull(),expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),revokedAt:timestamp("revoked_at",{withTimezone:true}),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()},t=>[foreignKey({name:"session_credentials_member_session_fk",columns:[t.sessionId,t.memberId],foreignColumns:[houseMembers.sessionId,houseMembers.id]}).onDelete("cascade"),uniqueIndex("session_credentials_hash_unique").on(t.credentialHash),check("session_credentials_hash_sha256",sql`length(${t.credentialHash}) = 64`)]);
