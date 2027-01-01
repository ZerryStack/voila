import type { Goal, GoalId } from "@voila/types";
import { and, asc, eq, notInArray } from "drizzle-orm";
import type { GoalDraft, GoalRepository } from "#features/goals/domain";
import { currentDb, goalSteps, goals } from "#shared/database";

type GoalRow = typeof goals.$inferSelect;
type StepRow = typeof goalSteps.$inferSelect;

const toGoal = (row: GoalRow, steps: StepRow[]): Goal => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  steps: steps.map(({ id, text, done }) => ({ id, text, done })),
});

const toRow = ({ steps: _steps, ...draft }: GoalDraft) => ({
  title: draft.title,
  area: draft.area,
  why: draft.why,
  targetOn: draft.targetOn,
  finishedOn: draft.finishedOn,
  note: draft.note,
  createdAt: new Date(draft.createdAt),
});

export class DrizzleGoalRepository implements GoalRepository {
  async list(): Promise<Goal[]> {
    const rows = await currentDb().select().from(goals).orderBy(asc(goals.id));
    const steps = await currentDb().select().from(goalSteps).orderBy(asc(goalSteps.position));
    const byGoal = Map.groupBy(steps, (step) => step.goalId);
    return rows.map((row) => toGoal(row, byGoal.get(row.id) ?? []));
  }

  /** Locks the row, so two changes to one goal inside write() can't overwrite each other. */
  async find(id: GoalId): Promise<Goal | null> {
    const [row] = await currentDb().select().from(goals).where(eq(goals.id, id)).for("update");
    return row ? toGoal(row, await this.stepsOf(id)) : null;
  }

  async insert(draft: GoalDraft): Promise<Goal> {
    const [row] = await currentDb().insert(goals).values(toRow(draft)).returning();
    if (!row) throw new Error("The goal was not inserted.");
    return this.saveSteps(row, draft);
  }

  async save(id: GoalId, draft: GoalDraft): Promise<Goal> {
    const [row] = await currentDb().update(goals).set(toRow(draft)).where(eq(goals.id, id)).returning();
    if (!row) throw new Error("The goal was not saved.");
    return this.saveSteps(row, draft);
  }

  async remove(id: GoalId): Promise<boolean> {
    const removed = await currentDb().delete(goals).where(eq(goals.id, id)).returning({ id: goals.id });
    return removed.length > 0;
  }

  private stepsOf(id: GoalId): Promise<StepRow[]> {
    return currentDb()
      .select()
      .from(goalSteps)
      .where(eq(goalSteps.goalId, id))
      .orderBy(asc(goalSteps.position))
      .then((rows) => rows);
  }

  private async saveSteps(row: GoalRow, draft: GoalDraft): Promise<Goal> {
    const db = currentDb();
    const kept = draft.steps.flatMap((step) => step.id ?? []);
    await db
      .delete(goalSteps)
      .where(and(eq(goalSteps.goalId, row.id), kept.length > 0 ? notInArray(goalSteps.id, kept) : undefined));
    for (const [position, { id, text, done }] of draft.steps.entries()) {
      if (id === null) await db.insert(goalSteps).values({ goalId: row.id, position, text, done });
      else await db.update(goalSteps).set({ position, text, done }).where(eq(goalSteps.id, id));
    }
    return toGoal(row, await this.stepsOf(row.id));
  }
}
