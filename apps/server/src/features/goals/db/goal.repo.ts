import type { Goal, GoalId } from "@voila/types";
import { and, asc, eq, notInArray } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { GoalDraft, GoalRepository } from "#features/goals/domain";
import { currentDb, goalEntries, goalPhotos, goalSteps, goals } from "#shared/database";

type GoalRow = typeof goals.$inferSelect;
type Parts = Pick<Goal, "steps" | "entries" | "photos">;

const toGoal = ({ countTarget, countDone, ...row }: GoalRow, parts: Parts): Goal => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  counter: countTarget === null ? null : { done: countDone, target: countTarget },
  ...parts,
});

const toRow = (draft: GoalDraft) => ({
  title: draft.title,
  area: draft.area,
  why: draft.why,
  targetOn: draft.targetOn,
  finishedOn: draft.finishedOn,
  note: draft.note,
  someday: draft.someday,
  countTarget: draft.counter?.target ?? null,
  countDone: draft.counter?.done ?? 0,
  createdAt: new Date(draft.createdAt),
});

export class DrizzleGoalRepository implements GoalRepository {
  async list(): Promise<Goal[]> {
    const rows = await currentDb().select().from(goals).orderBy(asc(goals.id));
    const partsOf = await this.parts();
    return rows.map((row) => toGoal(row, partsOf(row.id)));
  }

  /** Locks the row, so two changes to one goal inside write() can't overwrite each other. */
  async find(id: GoalId): Promise<Goal | null> {
    const [row] = await currentDb().select().from(goals).where(eq(goals.id, id)).for("update");
    return row ? toGoal(row, (await this.parts(id))(id)) : null;
  }

  async insert(draft: GoalDraft): Promise<Goal> {
    const [row] = await currentDb().insert(goals).values(toRow(draft)).returning();
    if (!row) throw new Error("The goal was not inserted.");
    return this.saveParts(row, draft);
  }

  async save(id: GoalId, draft: GoalDraft): Promise<Goal> {
    const [row] = await currentDb().update(goals).set(toRow(draft)).where(eq(goals.id, id)).returning();
    if (!row) throw new Error("The goal was not saved.");
    return this.saveParts(row, draft);
  }

  async remove(id: GoalId): Promise<boolean> {
    const removed = await currentDb().delete(goals).where(eq(goals.id, id)).returning({ id: goals.id });
    return removed.length > 0;
  }

  /** What belongs to one goal, or to every goal, ready to be looked up. */
  private async parts(only?: GoalId): Promise<(id: GoalId) => Parts> {
    const db = currentDb();
    const of = <T extends PgColumn>(column: T) => (only === undefined ? undefined : eq(column, only));
    const steps = Map.groupBy(
      await db.select().from(goalSteps).where(of(goalSteps.goalId)).orderBy(asc(goalSteps.position)),
      ({ goalId }) => goalId,
    );
    const entries = Map.groupBy(
      await db
        .select()
        .from(goalEntries)
        .where(of(goalEntries.goalId))
        .orderBy(asc(goalEntries.writtenOn), asc(goalEntries.id)),
      ({ goalId }) => goalId,
    );
    // An ID starts with the time, so this is the order they were added in.
    const photos = Map.groupBy(
      await db.select().from(goalPhotos).where(of(goalPhotos.goalId)).orderBy(asc(goalPhotos.id)),
      ({ goalId }) => goalId,
    );
    return (id) => ({
      steps: (steps.get(id) ?? []).map(({ id, text, done }) => ({ id, text, done })),
      entries: (entries.get(id) ?? []).map(({ id, writtenOn, text }) => ({ id, writtenOn, text })),
      photos: (photos.get(id) ?? []).map(({ id, width, height }) => ({ id, width, height })),
    });
  }

  private async saveParts(row: GoalRow, draft: GoalDraft): Promise<Goal> {
    const db = currentDb();
    const goalId = row.id;

    const steps = draft.steps.flatMap(({ id }) => id ?? []);
    await db.delete(goalSteps).where(and(eq(goalSteps.goalId, goalId), notInArray(goalSteps.id, steps)));
    for (const [position, { id, text, done }] of draft.steps.entries()) {
      if (id === null) await db.insert(goalSteps).values({ goalId, position, text, done });
      else await db.update(goalSteps).set({ position, text, done }).where(eq(goalSteps.id, id));
    }

    // Entries and photos are added and removed, never changed.
    const entries = draft.entries.flatMap(({ id }) => id ?? []);
    await db.delete(goalEntries).where(and(eq(goalEntries.goalId, goalId), notInArray(goalEntries.id, entries)));
    const written = draft.entries.filter(({ id }) => id === null);
    if (written.length > 0) {
      await db.insert(goalEntries).values(written.map(({ writtenOn, text }) => ({ goalId, writtenOn, text })));
    }

    const photos = draft.photos.map(({ id }) => id);
    await db.delete(goalPhotos).where(and(eq(goalPhotos.goalId, goalId), notInArray(goalPhotos.id, photos)));
    if (draft.photos.length > 0) {
      const added = draft.photos.map(({ id, width, height }) => ({ id, goalId, width, height }));
      await db.insert(goalPhotos).values(added).onConflictDoNothing();
    }
    return toGoal(row, (await this.parts(goalId))(goalId));
  }
}
