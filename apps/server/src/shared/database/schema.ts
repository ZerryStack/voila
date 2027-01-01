import type {
  Area,
  CommandId,
  EntryId,
  ErrorCode,
  GoalId,
  LocalDate,
  LockAfter,
  PasskeyId,
  PhotoId,
  StepId,
} from "@voila/types";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/** One row at most: the check makes a second owner impossible, even when two setups race. */
export const owner = pgTable(
  "owner",
  {
    id: integer("id").primaryKey().default(1),
    lockAfter: text("lock_after").$type<LockAfter>().notNull(),
    createdAt: instant("created_at").notNull(),
  },
  (table) => [check("owner_is_single", sql`${table.id} = 1`)],
);

export const passkeys = pgTable("passkeys", {
  id: serial("id").$type<PasskeyId>().primaryKey(),
  credentialId: text("credential_id").notNull().unique(),
  publicKey: text("public_key").notNull(),
  counter: integer("counter").notNull(),
  transports: jsonb("transports").$type<string[]>().notNull(),
  label: text("label").notNull(),
  createdAt: instant("created_at").notNull(),
  lastUsedAt: instant("last_used_at"),
});

export const challenges = pgTable("challenges", {
  challenge: text("challenge").primaryKey(),
  purpose: text("purpose").$type<"setup" | "unlock" | "add_passkey">().notNull(),
  expiresAt: instant("expires_at").notNull(),
});

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  passkeyId: integer("passkey_id")
    .$type<PasskeyId>()
    .notNull()
    .references(() => passkeys.id, { onDelete: "cascade" }),
  unlockedAt: instant("unlocked_at").notNull(),
  endsAt: instant("ends_at").notNull(),
});

export const goals = pgTable("goals", {
  id: uuid("id").$type<GoalId>().primaryKey(),
  title: text("title").notNull(),
  area: text("area").$type<Area>().notNull(),
  why: text("why").notNull(),
  targetOn: date("target_on", { mode: "string" }).$type<LocalDate>(),
  finishedOn: date("finished_on", { mode: "string" }).$type<LocalDate>(),
  note: text("note").notNull(),
  someday: boolean("someday").notNull().default(false),
  /** Null unless the goal is reached by counting. */
  countTarget: integer("count_target"),
  countDone: integer("count_done").notNull().default(0),
  createdAt: instant("created_at").notNull(),
  /** The version this goal last changed in. A device asks for everything after the last one it saw. */
  version: bigint("version", { mode: "number" }).notNull().default(0),
});

/** That a goal was deleted, and nothing about it, so other devices can let go of it too. */
export const deletedGoals = pgTable("deleted_goals", {
  id: uuid("id").$type<GoalId>().primaryKey(),
  version: bigint("version", { mode: "number" }).notNull(),
});

const ofGoal = () =>
  uuid("goal_id")
    .$type<GoalId>()
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" });

export const goalSteps = pgTable(
  "goal_steps",
  {
    id: uuid("id").$type<StepId>().primaryKey(),
    goalId: ofGoal(),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    done: boolean("done").notNull(),
  },
  (table) => [index("goal_steps_goal_id").on(table.goalId)],
);

export const goalEntries = pgTable(
  "goal_entries",
  {
    id: uuid("id").$type<EntryId>().primaryKey(),
    goalId: ofGoal(),
    writtenOn: date("written_on", { mode: "string" }).$type<LocalDate>().notNull(),
    /** Where it was among the goal's entries when it was written, to order two from one day. */
    position: integer("position").notNull(),
    text: text("text").notNull(),
  },
  (table) => [index("goal_entries_goal_id").on(table.goalId)],
);

/** Which photos belong to which goal. The pictures themselves are in Netlify Blobs, under the same ID. */
export const goalPhotos = pgTable(
  "goal_photos",
  {
    id: text("id").$type<PhotoId>().primaryKey(),
    goalId: ofGoal(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
  },
  (table) => [index("goal_photos_goal_id").on(table.goalId)],
);

/** The pair that proves a notification came from this site. One row, made the first time it is needed. */
export const pushKeys = pgTable(
  "push_keys",
  {
    id: integer("id").primaryKey().default(1),
    publicKey: text("public_key").notNull(),
    privateKey: text("private_key").notNull(),
  },
  (table) => [check("push_keys_is_single", sql`${table.id} = 1`)],
);

/** One for each device that asked for reminders. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text("endpoint").primaryKey(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  timeZone: text("time_zone").notNull(),
  createdAt: instant("created_at").notNull(),
});

/** The number of the last change to anything that syncs. One row. */
export const syncState = pgTable(
  "sync_state",
  {
    id: integer("id").primaryKey().default(1),
    version: bigint("version", { mode: "number" }).notNull(),
  },
  (table) => [check("sync_state_is_single", sql`${table.id} = 1`)],
);

/** Every command that has been run and how it ended, so that one sent twice is run once. Not what was in it. */
export const commands = pgTable("commands", {
  id: uuid("id").$type<CommandId>().primaryKey(),
  type: text("type").notNull(),
  /** Null when it was applied. */
  rejectedCode: text("rejected_code").$type<ErrorCode>(),
  rejectedMessage: text("rejected_message"),
  receivedAt: instant("received_at").notNull(),
});
