import { expect, test } from "bun:test";
import { GoalId, LocalDate } from "@voila/types";
import { TimelineView } from "#features/timeline/domain/timeline.view-model";
import { makeGoal } from "#testing/factories";

const goal = (id: number, title: string, note: string, day: string | null) =>
  makeGoal({ id: GoalId(id), title, note, finishedOn: day ? LocalDate(day) : null });
const goals = [
  goal(1, "Ran a 10K", "Rained the whole way.", "2025-03-08"),
  goal(2, "Baked crème brûlée", "", "2026-02-01"),
  goal(3, "Learn piano", "rain", null),
];
const titles = (search?: string) => TimelineView.build(goals, search).flatMap((year) => year.goals.map((g) => g.title));

test("years come newest first, without unfinished goals", () => {
  expect(TimelineView.build(goals).map(({ year }) => year)).toEqual([2026, 2025]);
  expect(titles()).toEqual(["Baked crème brûlée", "Ran a 10K"]);
});

test("a search looks in notes, ignores accents and case, and needs every word", () => {
  expect(titles("RAIN ran")).toEqual(["Ran a 10K"]);
  expect(titles("creme")).toEqual(["Baked crème brûlée"]);
  expect(titles("ran piano")).toEqual([]);
});
