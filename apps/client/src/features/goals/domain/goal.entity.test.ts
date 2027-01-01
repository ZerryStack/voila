import { expect, test } from "bun:test";
import { type Goal, GoalId, LocalDate, StepId } from "@voila/types";
import { GoalEntity } from "#features/goals/domain/goal.entity";
import { makeGoal } from "#testing/factories";

const goal = (id: number, over: Partial<Goal> = {}) =>
  makeGoal({ id: GoalId(String(id)), createdAt: `2026-01-01T00:00:0${id}.000Z`, ...over });
const done = (id: number, day: string) => goal(id, { finishedOn: LocalDate(day) });

test("finished goals come newest first, and the later one wins a tie", () => {
  const goals = [done(1, "2026-03-08"), goal(2), done(3, "2026-11-04"), done(4, "2026-03-08")];
  expect(GoalEntity.finished(goals).map(({ id }) => Number(id))).toEqual([3, 4, 1]);
});

test("a year holds only what was finished in it", () => {
  const goals = [done(1, "2025-12-31"), done(2, "2026-01-01")];
  expect(GoalEntity.finishedIn(goals, 2026).map(({ id }) => Number(id))).toEqual([2]);
  expect(GoalEntity.years(goals)).toEqual([2026, 2025]);
});

test("goals with a target come before goals without one", () => {
  const goals = [
    goal(1),
    goal(2, { targetOn: LocalDate("2027-05-01") }),
    goal(3, { targetOn: LocalDate("2027-02-01") }),
  ];
  expect(GoalEntity.inProgress(goals).map(({ id }) => Number(id))).toEqual([3, 2, 1]);
});

test("the next step is the first one not ticked", () => {
  const step = (id: number, ticked: boolean) => ({ id: StepId(String(id)), text: `${id}`, done: ticked });
  expect(GoalEntity.nextStep({ steps: [step(1, true), step(2, false), step(3, false)] })?.id).toBe(StepId("2"));
  expect(GoalEntity.nextStep({ steps: [step(1, true)] })).toBeNull();
});

test("someday goals are kept apart until they start", () => {
  const goals = [goal(1), goal(2, { someday: true }), goal(3, { someday: true }), done(4, "2026-01-01")];
  expect(GoalEntity.inProgress(goals).map(({ id }) => Number(id))).toEqual([1]);
  expect(GoalEntity.someday(goals).map(({ id }) => Number(id))).toEqual([3, 2]);
});

test("progress goes by the count before the steps", () => {
  const steps = [{ id: StepId("1"), text: "One", done: true }];
  expect(GoalEntity.progress({ counter: null, steps })).toEqual({ done: 1, target: 1 });
  expect(GoalEntity.progress({ counter: { done: 3, target: 12 }, steps })).toEqual({ done: 3, target: 12 });
  expect(GoalEntity.progress({ counter: null, steps: [] })).toBeNull();
});
