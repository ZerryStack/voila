import type { Backup, Goal, LocalDate, SavedGoal } from "@voila/types";

/** Every field by name, so nothing else a goal carries ends up in the file. Adding one to goals asks for it here. */
const save = (goal: Goal): SavedGoal => ({
  title: goal.title,
  area: goal.area,
  why: goal.why,
  targetOn: goal.targetOn,
  finishedOn: goal.finishedOn,
  note: goal.note,
  someday: goal.someday,
  counter: goal.counter,
  steps: goal.steps.map(({ text, done }) => ({ text, done })),
  entries: goal.entries.map(({ writtenOn, text }) => ({ writtenOn, text })),
  photos: goal.photos.map(({ id, width, height }) => ({ id, width, height })),
  createdAt: goal.createdAt,
});

export const BackupRules = {
  /** The same file, whether the server makes it every day or a device downloads it. */
  make: (goals: readonly Goal[], savedOn: LocalDate): Backup => ({ app: "voila", savedOn, goals: goals.map(save) }),

  /** One is made every day, so this is also how many there are. A deleted goal is erased after as long. */
  KEPT_DAYS: 30,

  /**
   * The goals that aren't here any more. A goal is recognized by the moment it was made, because it gets a new ID when it
   * comes back. Moments are compared, not text: one moment can be written in more than one way.
   */
  missing: (backup: Backup, here: readonly Pick<Goal, "createdAt">[]): SavedGoal[] => {
    const known = new Set(here.map(({ createdAt }) => Date.parse(createdAt)));
    return backup.goals.filter(({ createdAt }) => !known.has(Date.parse(createdAt)));
  },
} as const;
