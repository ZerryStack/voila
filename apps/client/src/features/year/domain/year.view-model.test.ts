import { expect, test } from "bun:test";
import { type Area, GoalId, LocalDate } from "@voila/types";
import { YearView } from "#features/year/domain/year.view-model";
import { makeGoal } from "#testing/factories";

const goal = (id: number, area: Area, day: string, note = "") =>
  makeGoal({ id: GoalId(String(id)), area, note, finishedOn: LocalDate(day) });
const goals = [
  goal(1, "home", "2024-05-01"),
  goal(2, "health", "2026-01-01", "Short"),
  goal(3, "learning", "2026-02-01", "A longer note"),
  goal(4, "learning", "2026-03-01"),
];

test("areas are counted, fullest first, and empty ones are left out", () => {
  const { total, areas } = YearView.build(goals, 2026, 2027);
  expect(total).toBe(3);
  expect(areas).toEqual([
    { area: "learning", count: 2 },
    { area: "health", count: 1 },
  ]);
});

test("the three longest notes are remembered, in the order they happened", () => {
  const noted = ["ccc", "b", "aaaa", "dd"].map((note, month) =>
    goal(10 + month, "life", `2026-0${month + 1}-01`, note),
  );
  expect(YearView.build(noted, 2026, 2027).remembered.map(({ note }) => note)).toEqual(["ccc", "aaaa", "dd"]);
  expect(YearView.build(goals, 2024, 2027).remembered).toEqual([]);
});

test.each([
  ["2026-11-30", null],
  ["2026-12-01", 2026],
  ["2027-01-15", 2026],
  ["2027-01-16", null],
])("on %s the year to look back on is %p", (day, year) => {
  expect(YearView.toLookBackOn(goals, LocalDate(day))).toBe(year);
});

test("a year with nothing in it isn't worth looking back on", () => {
  expect(YearView.toLookBackOn(goals, LocalDate("2026-01-02"))).toBeNull();
});

test("years with nothing in them are skipped, but this year can always be reached", () => {
  expect(YearView.build(goals, 2026, 2027)).toMatchObject({ previous: 2024, next: 2027 });
  expect(YearView.build(goals, 2027, 2027)).toMatchObject({ previous: 2026, next: null });
});
