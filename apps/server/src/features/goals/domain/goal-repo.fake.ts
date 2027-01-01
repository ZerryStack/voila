import { EntryId, type Goal, GoalId, StepId } from "@voila/types";
import type { GoalDraft, GoalRepository } from "#features/goals/domain/goal-repo";

export class FakeGoalRepository implements GoalRepository {
  private readonly rows = new Map<GoalId, Goal>();
  private lastId = 0;

  async list(): Promise<Goal[]> {
    return [...this.rows.values()];
  }

  async find(id: GoalId): Promise<Goal | null> {
    return this.rows.get(id) ?? null;
  }

  async insert(draft: GoalDraft): Promise<Goal> {
    return this.save(GoalId(++this.lastId), draft);
  }

  async save(id: GoalId, draft: GoalDraft): Promise<Goal> {
    const steps = draft.steps.map((step) => ({ ...step, id: step.id ?? StepId(++this.lastId) }));
    const entries = draft.entries.map((entry) => ({ ...entry, id: entry.id ?? EntryId(++this.lastId) }));
    const goal: Goal = { ...draft, id, steps, entries };
    this.rows.set(id, goal);
    return goal;
  }

  async remove(id: GoalId): Promise<boolean> {
    return this.rows.delete(id);
  }
}
