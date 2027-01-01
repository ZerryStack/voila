import type { Goal } from "@voila/types";

export const GoalEntity = {
  isFinished: (goal: Goal): boolean => goal.finishedOn !== null,

  /** Not done yet, and not put aside for someday. */
  isInProgress: (goal: Goal): boolean => !GoalEntity.isFinished(goal) && !goal.someday,
} as const;
