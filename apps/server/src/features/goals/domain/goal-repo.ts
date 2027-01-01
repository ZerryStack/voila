import type { Entry, Goal, GoalId, Step } from "@voila/types";

/** The same thing before it has been saved, when it may not have an ID yet. */
type Draft<T extends { id: unknown }> = Omit<T, "id"> & { id: T["id"] | null };

/** A goal as it is saved. A step or an entry with no ID yet is new. */
export type GoalDraft = Omit<Goal, "id" | "steps" | "entries"> & { steps: Draft<Step>[]; entries: Draft<Entry>[] };

export interface GoalRepository {
  list(): Promise<Goal[]>;
  find(id: GoalId): Promise<Goal | null>;
  insert(draft: GoalDraft): Promise<Goal>;
  save(id: GoalId, draft: GoalDraft): Promise<Goal>;
  remove(id: GoalId): Promise<boolean>;
}
