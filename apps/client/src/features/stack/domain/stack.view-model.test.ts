import { expect, test } from "bun:test";
import { GoalId, LocalDate } from "@voila/types";
import { StackView } from "#features/stack/domain/stack.view-model";
import { makeGoal } from "#testing/factories";

const year = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeGoal({
      id: GoalId(String(index + 1)),
      finishedOn: LocalDate("2026-05-01"),
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    }),
  );

test("an empty year has no stones", () => {
  expect(StackView.build(year(3), 2025)).toEqual({ stones: [], hidden: 0, total: 0 });
});

test.each([1, 2, 7, 12, 60])("with %p goals, every stone rests on one at least as wide", (count) => {
  const { stones, hidden, total } = StackView.build(year(count), 2026);
  const widths = stones.map((stone) => stone.width);
  expect(widths).toEqual([...widths].sort((a, b) => a - b));
  expect(widths.at(-1)).toBe(92);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(62);
  expect(stones.length + hidden).toBe(total);
  expect(stones.length).toBeLessThanOrEqual(12);
});

test("the newest goal is on top", () => {
  expect(Number(StackView.build(year(5), 2026).stones[0]?.goal.id)).toBe(5);
});
