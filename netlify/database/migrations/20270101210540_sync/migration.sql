CREATE TABLE "commands" (
	"id" uuid PRIMARY KEY,
	"type" text NOT NULL,
	"rejected_code" text,
	"rejected_message" text,
	"received_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deleted_goals" (
	"id" uuid PRIMARY KEY,
	"version" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_state" (
	"id" integer PRIMARY KEY DEFAULT 1,
	"version" bigint NOT NULL,
	CONSTRAINT "sync_state_is_single" CHECK ("id" = 1)
);
--> statement-breakpoint
-- Written by hand from here: a number can't be cast to a UUID. Each one goes into the last digits of a UUID instead, the
-- same way in every table, so everything still points to the goal it belongs to.
ALTER TABLE "goal_entries" DROP CONSTRAINT "goal_entries_goal_id_goals_id_fkey";--> statement-breakpoint
ALTER TABLE "goal_photos" DROP CONSTRAINT "goal_photos_goal_id_goals_id_fkey";--> statement-breakpoint
ALTER TABLE "goal_steps" DROP CONSTRAINT "goal_steps_goal_id_goals_id_fkey";--> statement-breakpoint
ALTER TABLE "goal_entries" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
DROP SEQUENCE "goal_entries_id_seq";--> statement-breakpoint
ALTER TABLE "goal_entries" ALTER COLUMN "id" SET DATA TYPE uuid USING ('00000000-0000-4000-8000-' || lpad(to_hex("id"), 12, '0'))::uuid;--> statement-breakpoint
ALTER TABLE "goal_steps" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
DROP SEQUENCE "goal_steps_id_seq";--> statement-breakpoint
ALTER TABLE "goal_steps" ALTER COLUMN "id" SET DATA TYPE uuid USING ('00000000-0000-4000-8000-' || lpad(to_hex("id"), 12, '0'))::uuid;--> statement-breakpoint
ALTER TABLE "goals" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
DROP SEQUENCE "goals_id_seq";--> statement-breakpoint
ALTER TABLE "goals" ALTER COLUMN "id" SET DATA TYPE uuid USING ('00000000-0000-4000-8000-' || lpad(to_hex("id"), 12, '0'))::uuid;--> statement-breakpoint
ALTER TABLE "goal_entries" ALTER COLUMN "goal_id" SET DATA TYPE uuid USING ('00000000-0000-4000-8000-' || lpad(to_hex("goal_id"), 12, '0'))::uuid;--> statement-breakpoint
ALTER TABLE "goal_photos" ALTER COLUMN "goal_id" SET DATA TYPE uuid USING ('00000000-0000-4000-8000-' || lpad(to_hex("goal_id"), 12, '0'))::uuid;--> statement-breakpoint
ALTER TABLE "goal_steps" ALTER COLUMN "goal_id" SET DATA TYPE uuid USING ('00000000-0000-4000-8000-' || lpad(to_hex("goal_id"), 12, '0'))::uuid;--> statement-breakpoint
ALTER TABLE "goal_entries" ADD CONSTRAINT "goal_entries_goal_id_goals_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "goal_photos" ADD CONSTRAINT "goal_photos_goal_id_goals_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "goal_steps" ADD CONSTRAINT "goal_steps_goal_id_goals_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "version" bigint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "goals" ALTER COLUMN "version" SET DEFAULT 0;--> statement-breakpoint
INSERT INTO "sync_state" ("version") VALUES (1);--> statement-breakpoint
ALTER TABLE "goal_entries" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "goal_entries" ALTER COLUMN "position" DROP DEFAULT;--> statement-breakpoint
UPDATE "goal_entries" SET "position" = "ordered"."place" FROM (SELECT "id", row_number() OVER (PARTITION BY "goal_id" ORDER BY "written_on", "id") - 1 AS "place" FROM "goal_entries") AS "ordered" WHERE "ordered"."id" = "goal_entries"."id";
