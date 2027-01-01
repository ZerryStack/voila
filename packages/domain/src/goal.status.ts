import type { Goal, LocalDate } from "@voila/types";

/** A goal that is finished, so its date is there. */
export type FinishedGoal = Goal & { finishedOn: LocalDate };

/** A goal is exactly one of these. */
export const GoalStatus = {
  isFinished: (goal: Goal): goal is FinishedGoal => goal.finishedOn !== null,
  isSomeday: (goal: Goal): boolean => !GoalStatus.isFinished(goal) && goal.someday,
  isInProgress: (goal: Goal): boolean => !GoalStatus.isFinished(goal) && !goal.someday,
} as const;
