import type { Goal } from "@voila/types";
import { type FinishedGoal, GoalEntity } from "#features/goals/domain";

export interface PlacedStone {
  goal: FinishedGoal;
  /** Percent of the space there is. */
  width: number;
  /** Percent of the stone's own width, left or right of center. */
  shift: number;
  shape: "a" | "b";
}

export interface StackLayout {
  /** From the top of the pile down, newest first. */
  stones: PlacedStone[];
  /** Older goals that don't fit. They are still on the timeline. */
  hidden: number;
  total: number;
}

const MOST = 12;
const NARROWEST = 62;
const WIDEST = 92;
const SHIFTS = [4, -5, 3, -3, 5, -2] as const;

export const StackView = {
  /** One year's goals as a pile that gets wider toward the ground, and never so tall that it fills the page. */
  build: (goals: readonly Goal[], year: number): StackLayout => {
    const finished = GoalEntity.finishedIn(goals, year);
    const shown = finished.slice(0, MOST);
    // A small pile sits low and wide. It only reaches its narrowest once there are enough stones to taper.
    const taper = Math.min((WIDEST - NARROWEST) / Math.max(shown.length - 1, 1), 7);
    const stones = shown.map((goal, index): PlacedStone => {
      const fromGround = shown.length - 1 - index;
      return {
        goal,
        width: Math.round(WIDEST - fromGround * taper),
        shift: fromGround === 0 ? 0 : (SHIFTS[fromGround % SHIFTS.length] ?? 0),
        shape: fromGround % 2 ? "b" : "a",
      };
    });
    return { stones, hidden: finished.length - shown.length, total: finished.length };
  },
} as const;
