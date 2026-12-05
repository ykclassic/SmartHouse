CREATE TYPE "public"."credential_type" AS ENUM('controller', 'display');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('owner', 'controller', 'display');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('active', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."time_of_day" AS ENUM('day', 'night');--> statement-breakpoint
CREATE TABLE "house_sessions" (
	"session_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"time_of_day" time_of_day DEFAULT 'day' NOT NULL,
	"front_door_locked" boolean DEFAULT true NOT NULL,
	"front_door_open" boolean DEFAULT false NOT NULL,
	"garage_door_open" boolean DEFAULT false NOT NULL,
	"porch_light_on" boolean DEFAULT false NOT NULL,
	"living_room_light_on" boolean DEFAULT false NOT NULL,
	"living_room_brightness_milli" integer DEFAULT 1000 NOT NULL,
	"living_room_fan_on" boolean DEFAULT false NOT NULL,
	"bedroom_light_on" boolean DEFAULT false NOT NULL,
	"bedroom_curtains_open" boolean DEFAULT true NOT NULL,
	"kitchen_light_on" boolean DEFAULT false NOT NULL,
	"ac_temp_celsius" integer DEFAULT 23 NOT NULL,
	"security_alarm_armed" boolean DEFAULT false NOT NULL,
	"state_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "house_sessions_brightness_range" CHECK ("house_sessions"."living_room_brightness_milli" BETWEEN 200 AND 2500),
	CONSTRAINT "house_sessions_ac_temp_range" CHECK ("house_sessions"."ac_temp_celsius" BETWEEN 16 AND 30),
	CONSTRAINT "house_sessions_state_version_nonnegative" CHECK ("house_sessions"."state_version" >= 0),
	CONSTRAINT "house_sessions_front_door_interlock" CHECK (NOT ("house_sessions"."front_door_open" AND "house_sessions"."front_door_locked"))
);
--> statement-breakpoint
CREATE TABLE "house_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"principal_id" text NOT NULL,
	"role" "member_role" NOT NULL,
	"status" "member_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "house_members_session_id_id_unique" UNIQUE("session_id","id")
);
--> statement-breakpoint
CREATE TABLE "session_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"credential_hash" text NOT NULL,
	"credential_type" "credential_type" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_credentials_hash_sha256" CHECK ("session_credentials"."credential_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "house_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "house_members" ADD CONSTRAINT "house_members_session_id_house_sessions_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."house_sessions"("session_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_credentials" ADD CONSTRAINT "session_credentials_session_id_house_sessions_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."house_sessions"("session_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_credentials" ADD CONSTRAINT "session_credentials_member_session_fk" FOREIGN KEY ("session_id","member_id") REFERENCES "public"."house_members"("session_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_events" ADD CONSTRAINT "house_events_session_id_house_sessions_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."house_sessions"("session_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "house_members_session_principal_unique" ON "house_members" USING btree ("session_id","principal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "session_credentials_hash_unique" ON "session_credentials" USING btree ("credential_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "house_events_session_idempotency_unique" ON "house_events" USING btree ("session_id","idempotency_key");
