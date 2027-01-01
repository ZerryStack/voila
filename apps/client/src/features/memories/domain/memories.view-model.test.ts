import { expect, test } from "bun:test";
import { LocalDate } from "@voila/types";
import { MemoriesView } from "#features/memories/domain/memories.view-model";
import { makeGoal } from "#testing/factories";

const done = (day: string) => makeGoal({ title: day, finishedOn: LocalDate(day) });
const pick = (days: string[], today: string) => {
  const memory = MemoriesView.pick(days.map(done), LocalDate(today));
  return memory && { day: memory.goal.title, years: memory.years, exact: memory.exact };
};

test("the very day wins over one nearby, and a recent year over an older one", () => {
  expect(pick(["2025-12-13", "2023-12-12", "2024-12-12"], "2026-12-12")).toEqual({
    day: "2024-12-12",
    years: 2,
    exact: true,
  });
});

test("a few days either side will do, but no more", () => {
  expect(pick(["2025-12-09"], "2026-12-12")).toEqual({ day: "2025-12-09", years: 1, exact: false });
  expect(pick(["2025-12-08"], "2026-12-12")).toBeNull();
});

test("something finished this week isn't a memory yet", () => {
  expect(pick(["2026-12-12", "2026-12-10"], "2026-12-12")).toBeNull();
});

test("New Year and leap days are no trouble", () => {
  expect(pick(["2025-12-31"], "2027-01-01")).toEqual({ day: "2025-12-31", years: 1, exact: false });
  expect(pick(["2026-01-01"], "2026-12-31")).toEqual({ day: "2026-01-01", years: 1, exact: false });
  expect(pick(["2024-02-29"], "2026-02-28")).toEqual({ day: "2024-02-29", years: 2, exact: true });
});
