import { expect, test } from "bun:test";
import { BackupSchema, type Goal, LocalDate, StepId } from "@voila/types";
import { BackupRules } from "#rules/backup.rules";
import { GoalRules } from "#rules/goal.rules";
import { createCommand } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const make = (over: Partial<Goal> = {}): Goal => ({
  ...(GoalRules.apply(null, createCommand(), now) as Goal),
  ...over,
});

test("a goal is recognized by its moment, however that is written", () => {
  const { id: _id, ...goal } = make();
  const goals = [
    { ...goal, createdAt: "2027-01-01T12:00:00Z" },
    { ...goal, createdAt: "2026-01-01T00:00:00Z" },
  ];
  const backup = BackupSchema.parse({ app: "voila", savedOn: "2027-01-01", goals });
  expect(BackupRules.missing(backup, [make()]).map(({ createdAt }) => createdAt)).toEqual(["2026-01-01T00:00:00Z"]);
});

test("a backup can be read back, and holds nothing but the goals", () => {
  const steps = [{ id: StepId(crypto.randomUUID()), text: "Buy goggles", done: true }];
  const goal = Object.assign(make({ steps }), { version: 7 });
  const backup = BackupRules.make([goal], LocalDate("2027-01-01"));
  expect(BackupSchema.parse(backup)).toEqual(backup);
  const [saved] = backup.goals;
  expect(saved).not.toHaveProperty("id");
  expect(saved).not.toHaveProperty("version");
  expect(saved?.steps).toEqual([{ text: "Buy goggles", done: true }]);
});
