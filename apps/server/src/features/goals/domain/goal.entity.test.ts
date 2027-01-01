import { expect, test } from "bun:test";
import { type Goal, GoalId, LocalDate, StepId } from "@voila/types";
import { GoalEntity } from "#features/goals/domain/goal.entity";

const now = new Date("2027-01-01T18:00:00Z");
const goal: Goal = {
  id: GoalId(1),
  title: "Swim 1 km",
  area: "health",
  why: "",
  targetOn: null,
  finishedOn: null,
  note: "",
  someday: false,
  counter: null,
  entries: [],
  photos: [],
  steps: [
    { id: StepId(1), text: "Join the pool", done: true },
    { id: StepId(2), text: "Swim 500 m", done: false },
  ],
  createdAt: now.toISOString(),
};
const on = (day: string) => ({ finishedOn: LocalDate(day), note: "Slow and steady." });

test("a goal can be finished with steps still open", () => {
  const finished = GoalEntity.finish(goal, on("2027-01-01"), now);
  expect(GoalEntity.isFinished(finished)).toBe(true);
  expect(finished.steps).toEqual(goal.steps);
});

test("tomorrow in UTC is allowed, because it may be today for the person", () => {
  expect(GoalEntity.finish(goal, on("2027-01-02"), now).finishedOn).toBe(LocalDate("2027-01-02"));
});

test("a day that can't have started anywhere is refused", () => {
  expect(() => GoalEntity.finish(goal, on("2027-01-03"), now)).toThrow("hasn't happened yet");
  expect(() => GoalEntity.logWin({ title: "Later", area: "life", ...on("2028-01-01") }, now)).toThrow();
});

test("finishing again changes the date and the note", () => {
  const first = GoalEntity.finish(goal, on("2026-12-30"), now);
  const second = GoalEntity.finish(first, { finishedOn: LocalDate("2026-12-31"), note: "Edited" }, now);
  expect(second).toMatchObject({ finishedOn: "2026-12-31", note: "Edited" });
});

test("reopening keeps the note", () => {
  const reopened = GoalEntity.reopen(GoalEntity.finish(goal, on("2027-01-01"), now));
  expect(reopened).toMatchObject({ finishedOn: null, note: "Slow and steady." });
});

test("an update keeps ticks, adds new steps and drops the ones left out", () => {
  const { title, area, why, targetOn } = goal;
  const steps = [
    { id: null, text: "Buy goggles" },
    { id: StepId(1), text: "Join the city pool" },
  ];
  expect(GoalEntity.update(goal, { title, area, why, targetOn, countTo: null, steps }).steps).toEqual([
    { id: null, text: "Buy goggles", done: false },
    { id: StepId(1), text: "Join the city pool", done: true },
  ]);
});

test("an update can't name another goal's step, or one step twice", () => {
  const { title, area, why, targetOn } = goal;
  const step = (id: number) => ({ id: StepId(id), text: "x" });
  expect(() => GoalEntity.update(goal, { title, area, why, targetOn, countTo: null, steps: [step(9)] })).toThrow(
    "gone",
  );
  expect(() =>
    GoalEntity.update(goal, { title, area, why, targetOn, countTo: null, steps: [step(1), step(1)] }),
  ).toThrow("once");
});

test("ticking the last step doesn't finish the goal", () => {
  const ticked = GoalEntity.setStep(goal, StepId(2), true);
  expect(ticked.steps.every((step) => step.done)).toBe(true);
  expect(GoalEntity.isFinished(ticked)).toBe(false);
});
