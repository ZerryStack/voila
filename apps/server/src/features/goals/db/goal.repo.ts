import type { Goal, GoalChanges, GoalId } from "@voila/types";
import { and, asc, eq, gt, inArray, isNotNull, isNull, lt, ne, notInArray } from "drizzle-orm";
import type { GoalRepository } from "#features/goals/domain";
import { currentDb, currentVersion, goalEntries, goalPhotos, goalSteps, goals, nextVersion } from "#shared/database";

type GoalRow = typeof goals.$inferSelect;
type Parts = Pick<Goal, "steps" | "entries" | "photos">;

const toGoal = (
  { countTarget, countDone, version: _version, deletedAt: _deletedAt, ...row }: GoalRow,
  parts: Parts,
): Goal => ({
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
  deletedAt: null,
});

/** What everything but syncing should see. */
const notDeleted = isNull(goals.deletedAt);

export class DrizzleGoalRepository implements GoalRepository {
  async list(): Promise<Goal[]> {
    const rows = await currentDb().select().from(goals).where(notDeleted).orderBy(asc(goals.createdAt), asc(goals.id));
    return this.withParts(rows);
  }

  /**
   * The version is read first. A goal that changes right after that may be sent twice, which does no harm. Read last, it
   * could be missed.
   */
  async changes(after: number): Promise<GoalChanges> {
    const db = currentDb();
    const version = await currentVersion();
    const changed = await db.select().from(goals).where(gt(goals.version, after)).orderBy(asc(goals.createdAt));
    const [gone, kept] = [changed.filter((row) => row.deletedAt), changed.filter((row) => !row.deletedAt)];
    return { version, goals: await this.withParts(kept), deleted: gone.map(({ id }) => id) };
  }

  async find(id: GoalId): Promise<Goal | null> {
    const rows = await currentDb()
      .select()
      .from(goals)
      .where(and(eq(goals.id, id), notDeleted))
      .for("update");
    return (await this.withParts(rows))[0] ?? null;
  }

  async wasDeleted(id: GoalId): Promise<boolean> {
    const rows = await currentDb()
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, id), isNotNull(goals.deletedAt)));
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
    const hasEntries = goal.entries.length > 0;
    if (hasEntries) {
      const entries = goal.entries.map((entry, position) => ({ ...entry, goalId, position }));
      await db.insert(goalEntries).values(entries).onConflictDoNothing();
    }

    const keptPhotos = goal.photos.map(({ id }) => id);
    await db.delete(goalPhotos).where(and(eq(goalPhotos.goalId, goalId), notInArray(goalPhotos.id, keptPhotos)));
    const hasPhotos = goal.photos.length > 0;
    if (hasPhotos) {
      const photos = goal.photos.map(({ id, width, height }) => ({ id, goalId, width, height }));
      // A goal brought back from a backup takes its photos over from the deleted one.
      await db.insert(goalPhotos).values(photos).onConflictDoUpdate({ target: goalPhotos.id, set: { goalId } });
    }
  }

  async remove(id: GoalId, now: Date): Promise<void> {
    await currentDb()
      .update(goals)
      .set({ deletedAt: now, version: await nextVersion() })
      .where(and(eq(goals.id, id), notDeleted));
  }

  async eraseDeleted(before: Date): Promise<number> {
    const db = currentDb();
    const erased = await db
      .update(goals)
      .set({ title: "", why: "", note: "" })
      .where(and(lt(goals.deletedAt, before), ne(goals.title, "")))
      .returning({ id: goals.id });
    const ids = erased.map(({ id }) => id);
    await db.delete(goalSteps).where(inArray(goalSteps.goalId, ids));
    await db.delete(goalEntries).where(inArray(goalEntries.goalId, ids));
    await db.delete(goalPhotos).where(inArray(goalPhotos.goalId, ids));
    return ids.length;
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
