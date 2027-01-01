import {
  type AddEntry,
  type CreateGoal,
  type EntryId,
  type FinishGoal,
  type Goal,
  LocalDate,
  type LogWin,
  PHOTO_LIMIT,
  type Photo,
  type PhotoId,
  type SavedGoal,
  type StepId,
  type UpdateGoal,
} from "@voila/types";
import { addDays } from "date-fns";
import type { GoalDraft } from "#features/goals/domain/goal-repo";
import { BusinessLogicError, EntityNotFoundError } from "#shared/domain";

export const GoalEntity = {
  isFinished: (goal: Pick<Goal, "finishedOn">): boolean => goal.finishedOn !== null,

  /** The latest day it can be anywhere on Earth. The server knows its own time, not the person's. */
  latestToday: (now: Date): LocalDate => LocalDate(addDays(now, 1).toISOString().slice(0, 10)),

  checkDay: (day: LocalDate, now: Date): void => {
    if (day > GoalEntity.latestToday(now)) {
      throw new BusinessLogicError("That day hasn't happened yet. Pick today or earlier.");
    }
  },

  create: ({ countTo, steps, ...input }: CreateGoal, now: Date): GoalDraft => ({
    ...input,
    counter: countTo === null ? null : { done: 0, target: countTo },
    steps: steps.map((text) => ({ id: null, text, done: false })),
    entries: [],
    photos: [],
    finishedOn: null,
    note: "",
    createdAt: now.toISOString(),
  }),

  /** Something already done. It follows the same rules as any other finish. */
  logWin: (input: LogWin, now: Date): GoalDraft => {
    const { title, area, ...finish } = input;
    const goal = { title, area, why: "", targetOn: null, someday: false, countTo: null, steps: [] };
    return GoalEntity.finish(GoalEntity.create(goal, now), finish, now);
  },

  /** Steps never decide this: a goal can be finished with steps still open. Finishing again changes the date and note. */
  finish: <T extends GoalDraft>(goal: T, input: FinishGoal, now: Date): T => {
    GoalEntity.checkDay(input.finishedOn, now);
    return { ...goal, finishedOn: input.finishedOn, note: input.note, someday: false };
  },

  /** Back to in progress. The note stays, in case it was finished by mistake. */
  reopen: <T extends GoalDraft>(goal: T): T => ({ ...goal, finishedOn: null }),

  /** Its date stays, and counts again once the goal is started. */
  setSomeday: (goal: Goal, someday: boolean): Goal => {
    if (GoalEntity.isFinished(goal)) throw new BusinessLogicError("That goal is already done.");
    return { ...goal, someday };
  },

  update: (goal: Goal, { countTo, ...input }: UpdateGoal): GoalDraft => {
    const steps = input.steps.map(({ id, text }) => {
      const existing = id === null ? undefined : goal.steps.find((step) => step.id === id);
      if (id !== null && !existing) throw new EntityNotFoundError("One of those steps is gone. Reload and try again.");
      return { id, text, done: existing?.done ?? false };
    });
    if (
      new Set(input.steps.flatMap(({ id }) => id ?? [])).size !== input.steps.filter(({ id }) => id !== null).length
    ) {
      throw new BusinessLogicError("A step can only be listed once.");
    }
    const counter = countTo === null ? null : { done: goal.counter?.done ?? 0, target: countTo };
    return { ...goal, ...input, counter, steps };
  },

  /** Going past the target is fine: 13 of 12 books is still good news. */
  count: (goal: Goal, by: number): Goal => {
    if (!goal.counter) throw new BusinessLogicError("That goal isn't counted.");
    return { ...goal, counter: { ...goal.counter, done: Math.max(0, goal.counter.done + by) } };
  },

  setStep: (goal: Goal, stepId: StepId, done: boolean): Goal => {
    if (!goal.steps.some((step) => step.id === stepId)) throw new EntityNotFoundError("That step is gone.");
    return { ...goal, steps: goal.steps.map((step) => (step.id === stepId ? { ...step, done } : step)) };
  },

  /** Oldest first. Two on one day keep the order they were written in. */
  addEntry: (goal: Goal, input: AddEntry, now: Date): GoalDraft => {
    GoalEntity.checkDay(input.writtenOn, now);
    if (goal.entries.length >= 500) throw new BusinessLogicError("That's 500 notes, the most one goal can have.");
    return { ...goal, entries: [...goal.entries, { id: null, ...input }] };
  },

  removeEntry: (goal: Goal, entryId: EntryId): Goal => ({
    ...goal,
    entries: goal.entries.filter(({ id }) => id !== entryId),
  }),

  addPhoto: (goal: Goal, photo: Photo): Goal => {
    if (goal.photos.length >= PHOTO_LIMIT) {
      throw new BusinessLogicError(`A goal can have ${PHOTO_LIMIT} photos. Remove one first.`);
    }
    return { ...goal, photos: [...goal.photos, photo] };
  },

  removePhoto: (goal: Goal, photoId: PhotoId): Goal => ({
    ...goal,
    photos: goal.photos.filter(({ id }) => id !== photoId),
  }),

  /** From a backup, keeping only the photos that can still be shown. */
  restore: (saved: SavedGoal, canShow: (id: PhotoId) => boolean): GoalDraft => ({
    ...saved,
    steps: saved.steps.map(({ text, done }) => ({ id: null, text, done })),
    entries: saved.entries.map(({ writtenOn, text }) => ({ id: null, writtenOn, text })),
    photos: saved.photos.filter(({ id }) => canShow(id)),
  }),
} as const;
