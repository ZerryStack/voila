import { beforeEach, expect, test } from "bun:test";
import { GoalRules } from "@voila/domain";
import { createCommand } from "@voila/domain/testing";
import { EntryId, type Goal, LocalDate, PhotoId, StepId } from "@voila/types";
import { DrizzleGoalRepository } from "#features/goals/db";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const goals = new DrizzleGoalRepository();
const uuid = () => crypto.randomUUID();
const photo = (time: number) => ({ id: PhotoId(`${time}-00000000-0000-4000-8000-000000000000`), width: 4, height: 3 });
const make = (over: Partial<Goal> = {}): Goal => {
  const steps = ["One", "Two"].map((text) => ({ id: StepId(uuid()), text }));
  const goal = GoalRules.apply(null, createCommand({ targetOn: LocalDate("2027-06-02"), countTo: 12, steps }), now);
  return { ...(goal as Goal), ...over };
};
const save = (goal: Goal) => write(() => goals.save(goal));

beforeEach(() => setupDatabase(now));

test("a goal comes back exactly as it was saved, with everything that belongs to it", async () => {
  const goal = make({
    someday: true,
    counter: { done: 3, target: 12 },
    entries: ["2026-12-01", "2027-01-01"].map((day) => ({
      id: EntryId(uuid()),
      writtenOn: LocalDate(day),
      text: day,
    })),
    photos: [photo(1_700_000_000_000), photo(1_800_000_000_000)],
  });
  await save(goal);
  expect(await goals.list()).toEqual([goal]);
  expect(await goals.find(goal.id)).toEqual(goal);
});

test("saving again reorders, adds and removes parts, and touches no other goal", async () => {
  const other = make({ photos: [photo(1_600_000_000_000)] });
  const goal = make({ photos: [photo(1_700_000_000_000)] });
  await save(other);
  await save(goal);
  const [one, two] = goal.steps as [Goal["steps"][number], Goal["steps"][number]];
  const changed = {
    ...goal,
    counter: null,
    photos: [],
    steps: [{ ...two, done: true }, { id: StepId(uuid()), text: "Three", done: false }, one],
  };
  await save(changed);
  expect(await goals.find(goal.id)).toEqual(changed);
  expect(await goals.find(other.id)).toEqual(other);
});

test("a device hears about what changed since it last asked, and nothing else", async () => {
  const [first, second] = [make(), make()];
  await save(first);
  await save(second);
  const all = await goals.changes(0);
  expect(all.goals).toHaveLength(2);
  expect(await goals.changes(all.version)).toEqual({ version: all.version, goals: [], deleted: [] });

  await save({ ...first, title: "Swim 2 km" });
  await write(() => goals.remove(second.id));
  const later = await goals.changes(all.version);
  expect(later.goals.map(({ title }) => title)).toEqual(["Swim 2 km"]);
  expect(later.deleted).toEqual([second.id]);
  expect(await goals.wasDeleted(second.id)).toBe(true);
});

test("removing a goal that isn't there leaves no mark", async () => {
  await write(() => goals.remove(make().id));
  expect(await goals.changes(0)).toEqual({ version: 0, goals: [], deleted: [] });
});

test("a write that fails leaves nothing behind, not even a version", async () => {
  const failing = write(async () => {
    await goals.save(make());
    throw new Error("stop");
  });
  await expect(failing).rejects.toThrow("stop");
  expect(await goals.changes(0)).toEqual({ version: 0, goals: [], deleted: [] });
});
