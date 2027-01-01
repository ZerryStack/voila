CREATE TABLE "goal_entries" (
	"id" serial PRIMARY KEY,
	"goal_id" integer NOT NULL,
	"written_on" date NOT NULL,
	"text" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goal_photos" (
	"id" text PRIMARY KEY,
	"goal_id" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_keys" (
	"id" integer PRIMARY KEY DEFAULT 1,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL,
	CONSTRAINT "push_keys_is_single" CHECK ("id" = 1)
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"endpoint" text PRIMARY KEY,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"time_zone" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "someday" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "count_target" integer;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "count_done" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "goal_entries_goal_id" ON "goal_entries" ("goal_id");--> statement-breakpoint
CREATE INDEX "goal_photos_goal_id" ON "goal_photos" ("goal_id");--> statement-breakpoint
ALTER TABLE "goal_entries" ADD CONSTRAINT "goal_entries_goal_id_goals_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "goal_photos" ADD CONSTRAINT "goal_photos_goal_id_goals_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE;