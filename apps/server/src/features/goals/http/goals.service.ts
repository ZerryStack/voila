import { BackupRules, GoalRules } from "@voila/domain";
import type { Backup, GoalChanges, GoalCommand, ImportResult } from "@voila/types";
import { inject } from "#di";
import { fileStoreToken } from "#features/files/domain";
import { goalRepoToken } from "#features/goals/domain";
import { write } from "#shared/database";
import { BusinessLogicError, clockToken } from "#shared/domain";

const clock = () => inject(clockToken);
const goalRepo = () => inject(goalRepoToken);
const fileStore = () => inject(fileStoreToken);

const save = async (command: GoalCommand): Promise<void> => {
  const now = clock().now();
  const before = await goalRepo().find(command.goalId);
  const after = GoalRules.apply(before, command, now);
  if (after) await goalRepo().save(after);
  else if (before) await goalRepo().remove(before.id, now);
};

export const GoalsService = {
  changes: (after: number): Promise<GoalChanges> => goalRepo().changes(after),

  /** Runs a command on the goal as it is now. The rules are the ones the device already ran. */
  change: (command: GoalCommand): Promise<void> => write(() => save(command)),

  /** Deleting wins: a goal can't come back because a device was slow to mention it. */
  add: (command: GoalCommand): Promise<void> =>
    write(async () => {
      const wasDeleted = await goalRepo().wasDeleted(command.goalId);
      if (wasDeleted) throw new BusinessLogicError("That goal was deleted.");
      await save(command);
    }),

  addPhoto: (command: GoalCommand & { type: "photo.add" }): Promise<void> =>
    write(async () => {
      const arrived = await fileStore().has(command.photo.id);
      if (!arrived) {
        throw new BusinessLogicError("That photo never arrived. Add it again.");
      }
      await save(command);
    }),

  /** Adds the goals that aren't here. It never changes one that is, so importing twice is harmless. */
  importBackup: async (backup: Backup): Promise<ImportResult> => {
    const stored = new Set(await fileStore().list());
    return write(async () => {
      const here = await goalRepo().list();
      const taken = new Set(here.flatMap(({ photos }) => photos.map(({ id }) => id)));
      const missing = BackupRules.missing(backup, here);
      for (const saved of missing) {
        await goalRepo().save(
          GoalRules.restore(saved, crypto.randomUUID.bind(crypto), (id) => stored.has(id) && !taken.has(id)),
        );
      }
      return { added: missing.length, skipped: backup.goals.length - missing.length };
    });
  },
} as const;
