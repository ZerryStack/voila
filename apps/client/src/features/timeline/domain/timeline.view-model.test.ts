import { expect, test } from "bun:test";
import { type Area, GoalId, LocalDate } from "@voila/types";
import { type TimelineFilter, TimelineView } from "#features/timeline/domain/timeline.view-model";
import { makeEntry, makeGoal } from "#testing/factories";

const goal = (id: number, title: string, note: string, day: string | null, area: Area = "life") =>
  makeGoal({ id: GoalId(String(id)), area, title, note, finishedOn: day ? LocalDate(day) : null });
const goals = [
  goal(1, "Ran a 10K", "Rained the whole way.", "2025-03-08", "health"),
  goal(2, "Baked crème brûlée", "", "2026-02-01", "home"),
  goal(3, "Learn piano", "rain", null),
];
const titles = (filter?: TimelineFilter) =>
  TimelineView.build(goals, filter).flatMap((year) => year.goals.map((g) => g.title));

test("years come newest first, without unfinished goals", () => {
  expect(TimelineView.build(goals).map(({ year }) => year)).toEqual([2026, 2025]);
  expect(titles()).toEqual(["Baked crème brûlée", "Ran a 10K"]);
});

test("a search looks in notes, ignores accents and case, and needs every word", () => {
  expect(titles({ search: "RAIN ran" })).toEqual(["Ran a 10K"]);
  expect(titles({ search: "creme" })).toEqual(["Baked crème brûlée"]);
  expect(titles({ search: "ran piano" })).toEqual([]);
});

test("an area and a year narrow it down together", () => {
  expect(titles({ area: "health" })).toEqual(["Ran a 10K"]);
  expect(titles({ year: 2026 })).toEqual(["Baked crème brûlée"]);
  expect(titles({ area: "health", year: 2026 })).toEqual([]);
});

test("progress notes are searched too", () => {
  const swim = makeGoal({ finishedOn: LocalDate("2026-01-01"), entries: [makeEntry({ text: "New goggles" })] });
  expect(TimelineView.build([swim], { search: "goggles" })).toHaveLength(1);
});

test("only choices that change something are offered", () => {
  expect(TimelineView.choices(goals)).toEqual({ areas: ["health", "home"], years: [2026, 2025] });
  expect(TimelineView.choices(goals.slice(0, 1))).toEqual({ areas: [], years: [] });
});
