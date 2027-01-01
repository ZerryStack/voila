import { beforeEach, expect, test } from "bun:test";
import { BackupSchema, type Goal, LocalDate } from "@voila/types";
import { inject } from "#di";
import { GoalEntity, goalRepoToken } from "#features/goals/domain";
import { GoalsService } from "#features/goals/http/goals.service";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");

beforeEach(() => setupDatabase(now));

test("steps ticked at the same moment all stay ticked", async () => {
  const goals = inject(goalRepoToken);
  const steps = ["One", "Two", "Three", "Four", "Five", "Six"];
  const draft = GoalEntity.create(
    { title: "Spanish A1", area: "learning", why: "", targetOn: null, someday: false, countTo: 12, steps },
    now,
  );
  const goal = await write(() => goals.insert(draft));
  await Promise.all(goal.steps.map((step) => GoalsService.setStep(goal.id, step.id, true)));
  expect((await goals.find(goal.id))?.steps.every((step) => step.done)).toBe(true);
});

test("taps on the counter at the same moment all count", async () => {
  const goals = inject(goalRepoToken);
  const input = {
    title: "Read",
    area: "learning",
    why: "",
    targetOn: null,
    someday: false,
    countTo: 12,
    steps: [],
  } as const;
  const goal = await write(() => goals.insert(GoalEntity.create({ ...input, steps: [] }, now)));
  await Promise.all([1, 1, 1, 1].map((by) => GoalsService.count(goal.id, by)));
  expect((await goals.find(goal.id))?.counter).toEqual({ done: 4, target: 12 });
});

test("a backup brings back what is missing, once", async () => {
  const goals = inject(goalRepoToken);
  const input = { title: "Ran a 10K", area: "health", finishedOn: LocalDate("2026-03-08"), note: "Rain" } as const;
  const goal = await GoalsService.logWin(input);
  await GoalsService.addEntry(goal.id, { writtenOn: LocalDate("2026-03-01"), text: "First try" });
  const [{ id: _id, ...saved }] = (await goals.list()) as [Goal];
  const backup = BackupSchema.parse({ app: "voila", savedOn: "2027-01-01", goals: [saved] });
  expect(await GoalsService.importBackup(backup)).toEqual({ added: 0, skipped: 1 });
  await GoalsService.remove(goal.id);
  expect(await GoalsService.importBackup(backup)).toEqual({ added: 1, skipped: 0 });
  expect(await goals.list()).toMatchObject([{ title: "Ran a 10K", note: "Rain", entries: [{ text: "First try" }] }]);
});
