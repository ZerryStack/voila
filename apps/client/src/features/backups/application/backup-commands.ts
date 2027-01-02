import { BackupRules } from "@voila/domain";
import { type Backup, BackupSchema, type GoalChanges, type ImportResult, type LocalDate } from "@voila/types";
import { BackupFile, NotABackup, type Photos } from "#features/backups/domain";
import { strings } from "#features/backups/language";
import { FileAddress, PendingFiles } from "#features/files";
import { goalsCollection, goalsFeed } from "#features/goals";
import { ApiFailure, request, requestFile } from "#shared/api";
import { Day, saveFile } from "#shared/lib";
import { attempt, Toasts } from "#shared/toast";

/** Adds what is missing, then shows it. */
const bringBack = async (backup: Backup, photos: Photos): Promise<ImportResult> => {
  const { goals: here } = await request<GoalChanges>("GET", "/goals");
  for (const id of BackupFile.photosToSend(backup, here)) {
    const image = photos.get(id);
    if (image) await request("PUT", FileAddress.path(id), new Blob([image], { type: "image/jpeg" }));
  }
  const result = await request<ImportResult>("POST", "/goals/import", backup);
  await goalsFeed.pull();
  Toasts.show(result.added === 0 ? strings.t("nothingNew") : strings.t("added", { count: result.added }));
  return result;
};

export const BackupCommands = {
  /** Every goal and every photo, in one file on this device, including what hasn't been sent yet. */
  download: () =>
    attempt(async () => {
      await goalsCollection.preload();
      const goals = goalsCollection.toArray;
      const photos: Photos = new Map();
      for (const { id } of goals.flatMap((goal) => goal.photos)) {
        try {
          photos.set(id, (await PendingFiles.read(id)) ?? (await requestFile(FileAddress.path(id))));
        } catch (error) {
          // A photo that is gone shouldn't stop the rest from being saved.
          const isGone = error instanceof ApiFailure && error.code === "not_found";
          if (!isGone) throw error;
        }
      }
      const today = Day.today();
      const file = BackupFile.pack(BackupRules.make(goals, today), photos);
      saveFile(new File([file], `voila-${today}.zip`, { type: "application/zip" }));
      return goals.length;
    }),

  importFile: (file: Blob) =>
    attempt(async () => {
      try {
        const { backup, photos } = BackupFile.unpack(new Uint8Array(await file.arrayBuffer()));
        return await bringBack(backup, photos);
      } catch (error) {
        if (!(error instanceof NotABackup)) throw error;
        Toasts.show(strings.t("notABackup"));
        return null;
      }
    }),

  /** The server still has the photos a backup mentions, so only the goals are sent. */
  restore: (day: LocalDate) =>
    attempt(async () => bringBack(BackupSchema.parse(await request("GET", `/backups/${day}`)), new Map())),
} as const;
