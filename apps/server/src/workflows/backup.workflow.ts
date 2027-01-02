import { BackupRules } from "@voila/domain";
import { inject } from "#di";
import { BackupEntity, backupStoreToken } from "#features/backups/domain";
import { FileEntity, fileStoreToken } from "#features/files/domain";
import { goalRepoToken } from "#features/goals/domain";
import { clockToken } from "#shared/domain";

const clock = () => inject(clockToken);
const goalRepo = () => inject(goalRepoToken);
const backupStore = () => inject(backupStoreToken);
const fileStore = () => inject(fileStoreToken);

/**
 * Saves every goal, lets go of the oldest backups, then deletes the files that neither a goal nor a kept backup has.
 * If anything here can't be read it stops before deleting a file.
 */
export const backUp = async (): Promise<{ goals: number; backupsRemoved: number; filesRemoved: number }> => {
  const now = clock().now();

  // Listed first, so a file that arrives while this runs is never looked at.
  const stored = await fileStore().list();
  const goals = await goalRepo().list();
  await backupStore().put(BackupRules.make(goals, BackupEntity.day(now)));

  const expired = BackupEntity.expired(await backupStore().days());
  for (const day of expired) await backupStore().remove(day);

  const kept = await Promise.all((await backupStore().days()).map((day) => backupStore().get(day)));
  const used = new Set([
    ...goals.flatMap((goal) => goal.photos.map(({ id }) => id)),
    ...kept.flatMap((backup) => (backup ? BackupEntity.photosIn(backup) : [])),
  ]);
  const unused = FileEntity.unused(stored, used, now);
  for (const id of unused) await fileStore().remove(id);

  return { goals: goals.length, backupsRemoved: expired.length, filesRemoved: unused.length };
};
