import { beforeEach, expect, test } from "bun:test";
import { CommandId } from "@voila/types";
import { DrizzleCommandLog } from "#shared/commands";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const log = new DrizzleCommandLog();
const id = CommandId("3b241101-e2bb-4255-8caf-4136c566a962");

beforeEach(() => setupDatabase(now));

test("the first claim wins, and later ones hear how it ended", async () => {
  expect(await write(() => log.claim(id, "goal.create", now))).toBeNull();
  expect(await write(() => log.claim(id, "goal.create", now))).toEqual({ id, status: "applied" });
  const rejected = { id, status: "rejected", code: "rule_broken", message: "No." } as const;
  await write(() => log.reject(rejected));
  expect(await write(() => log.claim(id, "goal.create", now))).toEqual(rejected);
});

test("a claim that wasn't finished doesn't count", async () => {
  const failing = write(async () => {
    await log.claim(id, "goal.create", now);
    throw new Error("stop");
  });
  await failing.catch(() => {});
  expect(await write(() => log.claim(id, "goal.create", now))).toBeNull();
});
