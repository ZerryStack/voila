import { beforeEach, expect, test } from "bun:test";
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
  const draft = GoalEntity.create({ title: "Spanish A1", area: "learning", why: "", targetOn: null, steps }, now);
  const goal = await write(() => goals.insert(draft));
  await Promise.all(goal.steps.map((step) => GoalsService.setStep(goal.id, step.id, true)));
  expect((await goals.find(goal.id))?.steps.every((step) => step.done)).toBe(true);
});
