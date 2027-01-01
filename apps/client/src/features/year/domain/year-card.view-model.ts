import type { Area, Goal } from "@voila/types";
import { StackView } from "#features/stack/domain";
import { Day } from "#shared/lib";

export interface CardStone {
  area: Area;
  title: string;
  day: string;
  shape: "a" | "b";
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A tall picture, the shape a phone shows best. */
export const CARD = { width: 1080, height: 1350, margin: 84, ground: 1180 } as const;
const TOP = 400;
const TALLEST = 116;

export const YearCardView = {
  /** Where each stone goes, in pixels from the top left. The pile stands on the ground and never reaches the title. */
  stones: (goals: readonly Goal[], year: number): CardStone[] => {
    const { stones } = StackView.build(goals, year);
    const room = CARD.width - 2 * CARD.margin;
    const height = Math.min(TALLEST, Math.floor((CARD.ground - TOP) / Math.max(stones.length, 1)));
    return stones.map(({ goal, width, shift, shape }, index) => {
      const wide = Math.round((room * width) / 100);
      return {
        area: goal.area,
        title: goal.title,
        day: Day.short(goal.finishedOn),
        shape,
        x: Math.round((CARD.width - wide) / 2 + (wide * shift) / 100),
        y: CARD.ground - height * (stones.length - index),
        width: wide,
        height,
      };
    });
  },
} as const;
