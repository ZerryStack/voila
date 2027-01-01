import { beforeEach, expect, test } from "bun:test";
import { type Goal, LocalDate } from "@voila/types";
import { DrizzleGoalRepository } from "#features/goals/db";
import { type GoalDraft, GoalEntity } from "#features/goals/domain";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const goals = new DrizzleGoalRepository();

beforeEach(() => setupDatabase(now));

const draft: GoalDraft = GoalEntity.create(
  { title: "Spanish A1", area: "learning", why: "Dinner", targetOn: LocalDate("2027-06-02"), steps: ["One", "Two"] },
  now,
);

test("a goal comes back exactly as it was saved", async () => {
  const saved = await write(() => goals.insert(draft));
  expect(await goals.list()).toEqual([saved]);
  expect(saved).toMatchObject({
    targetOn: "2027-06-02",
    createdAt: now.toISOString(),
    steps: [{ text: "One" }, { text: "Two" }],
  });
});

test("saving reorders, adds and removes steps, and touches no other goal", async () => {
  const other = await write(() => goals.insert(draft));
  const goal = await write(() => goals.insert(draft));
  const [one, two] = goal.steps as [Goal["steps"][number], Goal["steps"][number]];
  const steps = [
    { ...two, done: true },
    { id: null, text: "Three", done: false },
  ];
  const saved = await write(() => goals.save(goal.id, { ...goal, steps }));
  expect(saved.steps.map((step) => step.text)).toEqual(["Two", "Three"]);
  expect(saved.steps.some((step) => step.id === one.id)).toBe(false);
  expect(await goals.find(other.id)).toEqual(other);
});

test("a write that fails leaves nothing behind", async () => {
  const before = (await goals.list()).length;
  const failing = write(async () => {
    await goals.insert(draft);
    throw new Error("stop");
  });
  expect(failing).rejects.toThrow("stop");
  await failing.catch(() => {});
  expect(await goals.list()).toHaveLength(before);
});
