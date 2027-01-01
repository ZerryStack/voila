import { inject } from "#di";
import { BackupEntity, backupStoreToken } from "#features/backups/domain";
import { FileEntity, fileStoreToken } from "#features/files/domain";
import { goalRepoToken } from "#features/goals/domain";
import { clockToken } from "#shared/domain";

/**
 * Saves every goal, lets go of the oldest backups, then deletes the files that neither a goal nor a kept backup has.
 * If anything here can't be read it stops before deleting a file.
 */
export const backUp = async (): Promise<{ goals: number; backupsRemoved: number; filesRemoved: number }> => {
  const now = inject(clockToken).now();
  const backups = inject(backupStoreToken);
  const files = inject(fileStoreToken);

  // Listed first, so a file that arrives while this runs is never looked at.
  const stored = await files.list();
  const goals = await inject(goalRepoToken).list();
  await backups.put(BackupEntity.make(goals, now));

  const expired = BackupEntity.expired(await backups.days());
  for (const day of expired) await backups.remove(day);

  const kept = await Promise.all((await backups.days()).map((day) => backups.get(day)));
  const used = new Set([
    ...goals.flatMap((goal) => goal.photos.map(({ id }) => id)),
    ...kept.flatMap((backup) => (backup ? BackupEntity.photosIn(backup) : [])),
  ]);
  const unused = FileEntity.unused(stored, used, now);
  for (const id of unused) await files.remove(id);

  return { goals: goals.length, backupsRemoved: expired.length, filesRemoved: unused.length };
};
