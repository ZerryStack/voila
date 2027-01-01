import { beforeEach, expect, test } from "bun:test";
import { type Goal, LocalDate, PhotoId } from "@voila/types";
import { DrizzleGoalRepository } from "#features/goals/db";
import { type GoalDraft, GoalEntity } from "#features/goals/domain";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const goals = new DrizzleGoalRepository();

beforeEach(() => setupDatabase(now));

const draft: GoalDraft = GoalEntity.create(
  {
    title: "Spanish A1",
    area: "learning",
    why: "Dinner",
    targetOn: LocalDate("2027-06-02"),
    steps: ["One", "Two"],
    someday: false,
    countTo: 12,
  },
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

test("entries, photos and the count come back, and go when they are taken out", async () => {
  const photo = (time: number) => ({
    id: PhotoId(`${time}-00000000-0000-4000-8000-000000000000`),
    width: 4,
    height: 3,
  });
  const first = photo(1_700_000_000_000);
  const second = photo(1_800_000_000_000);
  const other = await write(() => goals.insert({ ...draft, photos: [photo(1_600_000_000_000)] }));
  const goal = await write(() =>
    goals.insert({
      ...draft,
      someday: true,
      counter: { done: 3, target: 12 },
      entries: [
        { id: null, writtenOn: LocalDate("2027-01-01"), text: "Later" },
        { id: null, writtenOn: LocalDate("2026-12-01"), text: "Earlier" },
      ],
      photos: [second, first],
    }),
  );
  expect(goal).toMatchObject({ someday: true, counter: { done: 3, target: 12 }, photos: [first, second] });
  expect(goal.entries.map(({ text }) => text)).toEqual(["Earlier", "Later"]);

  const saved = await write(() =>
    goals.save(goal.id, { ...goal, counter: null, entries: goal.entries.slice(1), photos: [second] }),
  );
  expect(saved).toMatchObject({ counter: null, entries: [{ text: "Later" }], photos: [second] });
  expect(await goals.find(other.id)).toEqual(other);
  await write(() => goals.remove(goal.id));
  expect(await goals.list()).toEqual([other]);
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
