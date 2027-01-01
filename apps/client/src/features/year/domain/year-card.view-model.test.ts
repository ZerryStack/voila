import { expect, test } from "bun:test";
import { CARD, YearCardView } from "#features/year/domain/year-card.view-model";
import { makeFinishedGoal } from "#testing/factories";

test.each([1, 7, 30])("%d goals make a pile that fits the picture", (count) => {
  const stones = YearCardView.stones(
    Array.from({ length: count }, () => makeFinishedGoal()),
    2026,
  );
  const last = stones.at(-1);
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBe(CARD.ground);
  for (const { x, y, width } of stones) {
    expect(y).toBeGreaterThanOrEqual(400);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(CARD.width);
  }
});
