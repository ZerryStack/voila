import type { Counter, Goal, LocalDate, Step } from "@voila/types";
import { Day } from "#shared/lib";

/** A goal that is finished, so its date is there. */
export type FinishedGoal = Goal & { finishedOn: LocalDate };

export const GoalEntity = {
  isFinished: (goal: Goal): goal is FinishedGoal => goal.finishedOn !== null,

  stepsDone: (goal: Pick<Goal, "steps">): number => goal.steps.filter((step) => step.done).length,

  nextStep: (goal: Pick<Goal, "steps">): Step | null => goal.steps.find((step) => !step.done) ?? null,

  /** Newest first. Two finished on one day keep the order they were added in, latest on top. */
  finished: (goals: readonly Goal[]): FinishedGoal[] =>
    goals
      .filter(GoalEntity.isFinished)
      .sort((a, b) => b.finishedOn.localeCompare(a.finishedOn) || b.createdAt.localeCompare(a.createdAt)),

  finishedIn: (goals: readonly Goal[], year: number): FinishedGoal[] =>
    GoalEntity.finished(goals).filter((goal) => Day.year(goal.finishedOn) === year),

  /** The soonest target first, then goals with no target. */
  inProgress: (goals: readonly Goal[]): Goal[] =>
    goals
      .filter((goal) => !GoalEntity.isFinished(goal) && !goal.someday)
      .sort(
        (a, b) => (a.targetOn ?? "9999").localeCompare(b.targetOn ?? "9999") || a.createdAt.localeCompare(b.createdAt),
      ),

  /** Ideas for later, the newest first. */
  someday: (goals: readonly Goal[]): Goal[] =>
    goals
      .filter((goal) => !GoalEntity.isFinished(goal) && goal.someday)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),

  /** How far along it is: by its count if it has one, or else by its steps. Null when there is nothing to go by. */
  progress: (goal: Pick<Goal, "counter" | "steps">): Counter | null =>
    goal.counter ?? (goal.steps.length > 0 ? { done: GoalEntity.stepsDone(goal), target: goal.steps.length } : null),

  /** Every year with something finished in it, newest first. */
  years: (goals: readonly Goal[]): number[] => [
    ...new Set(GoalEntity.finished(goals).map((goal) => Day.year(goal.finishedOn))),
  ],
} as const;
