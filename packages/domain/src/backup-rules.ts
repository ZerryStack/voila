import type { Backup, Goal, SavedGoal } from "@voila/types";

export const BackupRules = {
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
