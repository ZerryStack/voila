import type { Goal, GoalChanges, GoalId } from "@voila/types";
import { and, asc, eq, gt, inArray, notInArray } from "drizzle-orm";
import type { GoalRepository } from "#features/goals/domain";
import {
  currentDb,
  currentVersion,
  deletedGoals,
  goalEntries,
  goalPhotos,
  goalSteps,
  goals,
  nextVersion,
} from "#shared/database";

type GoalRow = typeof goals.$inferSelect;
type Parts = Pick<Goal, "steps" | "entries" | "photos">;

const toGoal = ({ countTarget, countDone, version: _version, ...row }: GoalRow, parts: Parts): Goal => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  counter: countTarget === null ? null : { done: countDone, target: countTarget },
  ...parts,
});

const toRow = (goal: Goal, version: number): GoalRow => ({
  id: goal.id,
  title: goal.title,
  area: goal.area,
  why: goal.why,
  targetOn: goal.targetOn,
  finishedOn: goal.finishedOn,
  note: goal.note,
  someday: goal.someday,
  countTarget: goal.counter?.target ?? null,
  countDone: goal.counter?.done ?? 0,
  createdAt: new Date(goal.createdAt),
  version,
});

export class DrizzleGoalRepository implements GoalRepository {
  async list(): Promise<Goal[]> {
    return this.withParts(await currentDb().select().from(goals).orderBy(asc(goals.createdAt), asc(goals.id)));
  }

  /**
   * The version is read first. A goal that changes right after that may be sent twice, which does no harm. Read last, it
   * could be missed.
   */
  async changes(after: number): Promise<GoalChanges> {
    const db = currentDb();
    const version = await currentVersion();
    const changed = await db.select().from(goals).where(gt(goals.version, after)).orderBy(asc(goals.createdAt));
    const withParts = await this.withParts(changed);
    const gone = await db.select({ id: deletedGoals.id }).from(deletedGoals).where(gt(deletedGoals.version, after));
    return { version, goals: withParts, deleted: gone.map(({ id }) => id) };
  }

  async find(id: GoalId): Promise<Goal | null> {
    const rows = await currentDb().select().from(goals).where(eq(goals.id, id)).for("update");
    return (await this.withParts(rows))[0] ?? null;
  }

  async wasDeleted(id: GoalId): Promise<boolean> {
    const rows = await currentDb().select({ id: deletedGoals.id }).from(deletedGoals).where(eq(deletedGoals.id, id));
    return rows.length > 0;
  }

  async save(goal: Goal): Promise<void> {
    const db = currentDb();
    const goalId = goal.id;
    const row = toRow(goal, await nextVersion());
    await db.insert(goals).values(row).onConflictDoUpdate({ target: goals.id, set: row });

    const steps = goal.steps.map(({ id, text, done }, position) => ({ id, goalId, position, text, done }));
    const keptSteps = steps.map(({ id }) => id);
    await db.delete(goalSteps).where(and(eq(goalSteps.goalId, goalId), notInArray(goalSteps.id, keptSteps)));
    for (const step of steps) {
      await db.insert(goalSteps).values(step).onConflictDoUpdate({ target: goalSteps.id, set: step });
    }

    // Entries and photos are added and removed, never changed.
    const keptEntries = goal.entries.map(({ id }) => id);
    await db.delete(goalEntries).where(and(eq(goalEntries.goalId, goalId), notInArray(goalEntries.id, keptEntries)));
    if (goal.entries.length > 0) {
      const entries = goal.entries.map((entry, position) => ({ ...entry, goalId, position }));
      await db.insert(goalEntries).values(entries).onConflictDoNothing();
    }

    const keptPhotos = goal.photos.map(({ id }) => id);
    await db.delete(goalPhotos).where(and(eq(goalPhotos.goalId, goalId), notInArray(goalPhotos.id, keptPhotos)));
    if (goal.photos.length > 0) {
      const photos = goal.photos.map(({ id, width, height }) => ({ id, goalId, width, height }));
      await db.insert(goalPhotos).values(photos).onConflictDoNothing();
    }
  }

  async remove(id: GoalId): Promise<void> {
    const removed = await currentDb().delete(goals).where(eq(goals.id, id)).returning({ id: goals.id });
    if (removed.length === 0) return;
    await currentDb()
      .insert(deletedGoals)
      .values({ id, version: await nextVersion() });
  }

  /** Adds what belongs to each goal. */
  private async withParts(rows: GoalRow[]): Promise<Goal[]> {
    if (rows.length === 0) return [];
    const db = currentDb();
    const ids = rows.map(({ id }) => id);
    const byGoal = <T extends { goalId: GoalId }>(parts: T[]) => Map.groupBy(parts, ({ goalId }) => goalId);
    const steps = byGoal(
      await db.select().from(goalSteps).where(inArray(goalSteps.goalId, ids)).orderBy(asc(goalSteps.position)),
    );
    const entries = byGoal(
      await db
        .select()
        .from(goalEntries)
        .where(inArray(goalEntries.goalId, ids))
        .orderBy(asc(goalEntries.writtenOn), asc(goalEntries.position)),
    );
    // An ID starts with the time, so this is the order they were added in.
    const photos = byGoal(
      await db.select().from(goalPhotos).where(inArray(goalPhotos.goalId, ids)).orderBy(asc(goalPhotos.id)),
    );
    return rows.map((row) =>
      toGoal(row, {
        steps: (steps.get(row.id) ?? []).map(({ id, text, done }) => ({ id, text, done })),
        entries: (entries.get(row.id) ?? []).map(({ id, writtenOn, text }) => ({ id, writtenOn, text })),
        photos: (photos.get(row.id) ?? []).map(({ id, width, height }) => ({ id, width, height })),
      }),
    );
  }
}
