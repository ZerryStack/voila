import type { Goal, GoalChanges, GoalId } from "@voila/types";
import type { GoalRepository } from "#features/goals/domain/goal.repo.port";

export class FakeGoalRepository implements GoalRepository {
  private readonly rows = new Map<GoalId, { goal: Goal; version: number }>();
  private readonly deleted = new Map<GoalId, { version: number; at: Date | null }>();
  private version = 0;

  async list(): Promise<Goal[]> {
    return [...this.rows.values()].map(({ goal }) => goal);
  }

  async changes(after: number): Promise<GoalChanges> {
    return {
      version: this.version,
      goals: [...this.rows.values()].filter(({ version }) => version > after).map(({ goal }) => goal),
      deleted: [...this.deleted].filter(([, { version }]) => version > after).map(([id]) => id),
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

  async remove(id: GoalId, now: Date): Promise<void> {
    const wasHere = this.rows.delete(id);
    if (wasHere) this.deleted.set(id, { version: ++this.version, at: now });
  }

  async eraseDeleted(before: Date): Promise<number> {
    const old = [...this.deleted].filter(([, { at }]) => at !== null && at < before);
    for (const [id, { version }] of old) this.deleted.set(id, { version, at: null });
    return old.length;
  }
}
