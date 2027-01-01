import { GoalRules } from "@voila/domain";
import type { Backup, GoalChanges, GoalCommand, ImportResult, PhotoId } from "@voila/types";
import { inject } from "#di";
import { goalRepoToken, PhotoEntity, photoStoreToken } from "#features/goals/domain";
import { write } from "#shared/database";
import { BusinessLogicError, clockToken, EntityNotFoundError } from "#shared/domain";

const save = async (command: GoalCommand): Promise<void> => {
  const repo = inject(goalRepoToken);
  const now = inject(clockToken).now();
  const before = await repo.find(command.goalId);
  const after = GoalRules.apply(before, command, now);
  if (after) await repo.save(after);
  else if (before) await repo.remove(before.id, now);
};

export const GoalsService = {
  changes: (after: number): Promise<GoalChanges> => inject(goalRepoToken).changes(after),

  /** Runs a command on the goal as it is now. The rules are the ones the device already ran. */
  change: (command: GoalCommand): Promise<void> => write(() => save(command)),

  /** Deleting wins: a goal can't come back because a device was slow to mention it. */
  add: (command: GoalCommand): Promise<void> =>
    write(async () => {
      if (await inject(goalRepoToken).wasDeleted(command.goalId))
        throw new BusinessLogicError("That goal was deleted.");
      await save(command);
    }),

  addPhoto: (command: GoalCommand & { type: "photo.add" }): Promise<void> =>
    write(async () => {
      if (!(await inject(photoStoreToken).has(command.photo.id))) {
        throw new BusinessLogicError("That photo never arrived. Add it again.");
      }
      await save(command);
    }),

  /** Comes before the command that gives it to a goal. If that never follows, the backup workflow clears it away. */
  storePhoto: async (id: PhotoId, image: ArrayBuffer): Promise<void> => {
    PhotoEntity.check(image);
    await inject(photoStoreToken).put(id, image);
  },
  photo: async (id: PhotoId): Promise<ArrayBuffer> => {
    const image = await inject(photoStoreToken).get(id);
    if (!image) throw new EntityNotFoundError("That photo is gone.");
    return image;
  },

  /** Adds the goals that aren't here. It never changes one that is, so importing twice is harmless. */
  importBackup: async (backup: Backup): Promise<ImportResult> => {
    const stored = new Set(await inject(photoStoreToken).list());
    return write(async () => {
      const repo = inject(goalRepoToken);
      const here = await repo.list();
      const known = new Set(here.map(({ createdAt }) => createdAt));
      const taken = new Set(here.flatMap(({ photos }) => photos.map(({ id }) => id)));
      const missing = backup.goals.filter(({ createdAt }) => !known.has(new Date(createdAt).toISOString()));
      for (const saved of missing) {
        await repo.save(
          GoalRules.restore(saved, crypto.randomUUID.bind(crypto), (id) => stored.has(id) && !taken.has(id)),
        );
      }
      return { added: missing.length, skipped: backup.goals.length - missing.length };
    });
  },
} as const;
