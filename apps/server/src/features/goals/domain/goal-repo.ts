import type { Goal, GoalChanges, GoalId } from "@voila/types";

export interface GoalRepository {
  list(): Promise<Goal[]>;
  /** What is different since a version. Everything, for version 0. */
  changes(after: number): Promise<GoalChanges>;
  /** Inside write(), this locks the goal, so changes to it happen one at a time. */
  find(id: GoalId): Promise<Goal | null>;
  wasDeleted(id: GoalId): Promise<boolean>;
  /** Adds it, or replaces what is there. */
  save(goal: Goal): Promise<void>;
  /** Hides it from everything above, and lets other devices hear about it. */
  remove(id: GoalId, now: Date): Promise<void>;
  /** Erases what was in goals deleted before a date, and says how many. That they were deleted is kept. */
  eraseDeleted(before: Date): Promise<number>;
}
