import {
  type FileId,
  type FinishedGoal,
  type Goal,
  type GoalCommand,
  type GoalCommandOf,
  LocalDate,
  PHOTO_LIMIT,
  type SavedGoal,
  STEP_LIMIT,
} from "@voila/types";
import { addDays } from "date-fns";
import { RuleError } from "#rule.error";

const ENTRY_LIMIT = 500;

/** The latest day it can be anywhere on Earth. Neither side knows for sure what time the other thinks it is. */
const checkDay = (day: LocalDate, now: Date): void => {
  const latest = LocalDate(addDays(now, 1).toISOString().slice(0, 10));
  const isInTheFuture = day > latest;
  if (isInTheFuture) {
    throw new RuleError("That day hasn't happened yet. Pick today or earlier.");
  }
};

/** When the person did it, which can be days before the server hears. A clock that runs fast is held back. */
const madeAt = (command: GoalCommand, now: Date): string =>
  new Date(Math.min(Date.parse(command.issuedAt), now.getTime())).toISOString();

const counter = (countTo: number | null, done = 0): Goal["counter"] =>
  countTo === null ? null : { done, target: countTo };

const create = (command: GoalCommandOf<"goal.create">, now: Date): Goal => ({
  id: command.goalId,
  title: command.title,
  area: command.area,
  why: command.why,
  targetOn: command.targetOn,
  finishedOn: null,
  note: "",
  someday: command.someday,
  counter: counter(command.countTo),
  steps: command.steps.map(({ id, text }) => ({ id, text, done: false })),
  entries: [],
  photos: [],
  createdAt: madeAt(command, now),
});

/** Steps never decide this: a goal can be finished with steps still open. */
const finish = (goal: Goal, { finishedOn, note }: Pick<Goal, "note"> & { finishedOn: LocalDate }, now: Date): Goal => {
  checkDay(finishedOn, now);
  return { ...goal, finishedOn, note, someday: false };
};

const logWin = ({ title, area, finishedOn, note, ...command }: GoalCommandOf<"goal.logWin">, now: Date): Goal => {
  const plain = { title, area, why: "", targetOn: null, someday: false, countTo: null, steps: [] };
  return finish(create({ ...command, ...plain, type: "goal.create" }, now), { finishedOn, note }, now);
};

/** A step that is gone stays gone, even when another device renamed it. */
const edit = (goal: Goal, { changes, steps }: GoalCommandOf<"goal.edit">): Goal => {
  const { countTo, ...rest } = changes;
  const names = new Map(steps.renamed.map(({ id, text }) => [id, text]));
  const kept = goal.steps
    .filter(({ id }) => !steps.removed.includes(id))
    .map((step) => ({ ...step, text: names.get(step.id) ?? step.text }));
  const all = [...kept, ...steps.added.map(({ id, text }) => ({ id, text, done: false }))];
  const tooMany = all.length > STEP_LIMIT;
  if (tooMany) throw new RuleError(`Keep it to ${STEP_LIMIT} steps.`);
  return {
    ...goal,
    ...rest,
    counter: countTo === undefined ? goal.counter : counter(countTo, goal.counter?.done),
    steps: all,
  };
};

/** Every command but the ones that make a goal. Null means the goal is gone afterwards. */
const change = (
  goal: Goal,
  command: Exclude<GoalCommand, { type: "goal.create" | "goal.logWin" }>,
  now: Date,
): Goal | null => {
  switch (command.type) {
    case "goal.edit":
      return edit(goal, command);
    case "goal.finish":
      return finish(goal, command, now);
    case "goal.reopen":
      // The note stays, in case it was finished by mistake.
      return { ...goal, finishedOn: null };
    case "goal.setSomeday": {
      // Its target date stays too, and counts again once the goal is started.
      const isFinished = GoalRules.isFinished(goal);
      if (isFinished) throw new RuleError("That goal is already done.");
      return { ...goal, someday: command.someday };
    }
    case "goal.count":
      // Going past the target is fine: 13 of 12 books is still good news.
      if (!goal.counter) throw new RuleError("That goal isn't counted.");
      return { ...goal, counter: { ...goal.counter, done: Math.max(0, goal.counter.done + command.by) } };
    case "goal.delete":
      return null;
    case "step.setDone": {
      const exists = goal.steps.some(({ id }) => id === command.stepId);
      if (!exists) throw new RuleError("That step is gone.", "not_found");
      return {
        ...goal,
        steps: goal.steps.map((step) => (step.id === command.stepId ? { ...step, done: command.done } : step)),
      };
    }
    case "entry.add": {
      checkDay(command.writtenOn, now);
      const isFull = goal.entries.length >= ENTRY_LIMIT;
      if (isFull) {
        throw new RuleError(`That's ${ENTRY_LIMIT} notes, the most one goal can have.`);
      }
      const entry = { id: command.entryId, writtenOn: command.writtenOn, text: command.text };
      // Oldest first. Two on one day keep the order they were written in.
      const entries = [...goal.entries, entry].sort((a, b) => a.writtenOn.localeCompare(b.writtenOn));
      return { ...goal, entries };
    }
    case "entry.remove":
      return { ...goal, entries: goal.entries.filter(({ id }) => id !== command.entryId) };
    case "photo.add": {
      const hasRoom = GoalRules.hasRoomForPhoto(goal);
      if (!hasRoom) {
        throw new RuleError(`A goal can have ${PHOTO_LIMIT} photos. Remove one first.`);
      }
      // An ID starts with the time, so this is the order they were added in.
      return { ...goal, photos: [...goal.photos, command.photo].sort((a, b) => a.id.localeCompare(b.id)) };
    }
    case "photo.remove":
      return { ...goal, photos: goal.photos.filter(({ id }) => id !== command.photoId) };
  }
};

/**
 * What a command does to a goal. The device runs this to show the result at once, and the server runs it again to decide.
 * They can only disagree when the server knows something the device didn't.
 */
export const GoalRules = {
  /** A goal is exactly one of these three. */
  isFinished: (goal: Goal): goal is FinishedGoal => goal.finishedOn !== null,
  isInProgress: (goal: Goal): boolean => !GoalRules.isFinished(goal) && !goal.someday,
  isSomeday: (goal: Goal): boolean => !GoalRules.isFinished(goal) && goal.someday,

  /** Takes any list of steps, because a form counts the ones it hasn't saved yet. */
  hasRoomForStep: (steps: readonly unknown[]): boolean => steps.length < STEP_LIMIT,
  hasRoomForPhoto: ({ photos }: Pick<Goal, "photos">): boolean => photos.length < PHOTO_LIMIT,

  apply: (goal: Goal | null, command: GoalCommand, now: Date): Goal | null => {
    if (command.type === "goal.create" || command.type === "goal.logWin") {
      if (goal) throw new RuleError("That goal is already here.");
      return command.type === "goal.create" ? create(command, now) : logWin(command, now);
    }
    // Deleting twice is still deleted.
    const alreadyDeleted = goal === null && command.type === "goal.delete";
    if (alreadyDeleted) return null;
    if (!goal) throw new RuleError("That goal is gone.", "not_found");
    return change(goal, command, now);
  },

  /** From a backup, with new IDs, keeping only the photos that can still be shown. */
  restore: (saved: SavedGoal, newId: () => string, canShow: (id: FileId) => boolean): Goal => ({
    ...saved,
    id: newId() as Goal["id"],
    steps: saved.steps.map(({ text, done }) => ({ id: newId() as Goal["steps"][number]["id"], text, done })),
    entries: saved.entries.map(({ writtenOn, text }) => ({
      id: newId() as Goal["entries"][number]["id"],
      writtenOn,
      text,
    })),
    photos: saved.photos.filter(({ id }) => canShow(id)),
  }),
} as const;
