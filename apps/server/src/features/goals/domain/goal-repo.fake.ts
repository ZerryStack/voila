import type { Goal, GoalChanges, GoalId } from "@voila/types";
import type { GoalRepository } from "#features/goals/domain/goal-repo";

export class FakeGoalRepository implements GoalRepository {
  private readonly rows = new Map<GoalId, { goal: Goal; version: number }>();
  private readonly deleted = new Map<GoalId, number>();
  private version = 0;

  async list(): Promise<Goal[]> {
    return [...this.rows.values()].map(({ goal }) => goal);
  }

  async changes(after: number): Promise<GoalChanges> {
    return {
      version: this.version,
      goals: [...this.rows.values()].filter(({ version }) => version > after).map(({ goal }) => goal),
      deleted: [...this.deleted].filter(([, version]) => version > after).map(([id]) => id),
    };
  }

  async find(id: GoalId): Promise<Goal | null> {
    return this.rows.get(id)?.goal ?? null;
  }

  async wasDeleted(id: GoalId): Promise<boolean> {
    return this.deleted.has(id);
  }

  async save(goal: Goal): Promise<void> {
    this.rows.set(goal.id, { goal, version: ++this.version });
  }

  async remove(id: GoalId): Promise<void> {
    if (this.rows.delete(id)) this.deleted.set(id, ++this.version);
  }
}
