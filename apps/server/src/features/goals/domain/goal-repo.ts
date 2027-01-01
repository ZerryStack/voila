import type { Goal, GoalId, StepId } from "@voila/types";

/** A goal as it is saved. A step with no ID yet is new. */
export type GoalDraft = Omit<Goal, "id" | "steps"> & { steps: { id: StepId | null; text: string; done: boolean }[] };

export interface GoalRepository {
  list(): Promise<Goal[]>;
  find(id: GoalId): Promise<Goal | null>;
  insert(draft: GoalDraft): Promise<Goal>;
  save(id: GoalId, draft: GoalDraft): Promise<Goal>;
  remove(id: GoalId): Promise<boolean>;
}
