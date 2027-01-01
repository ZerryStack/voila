import { type Backup, BackupSchema, type Goal, type ImportResult, type LocalDate } from "@voila/types";
import { BackupFile, NotABackup, type Photos } from "#features/backups/domain";
import { strings } from "#features/backups/language";
import { goalsCollection } from "#features/goals";
import { ApiFailure, request, requestFile } from "#shared/api";
import { Day, saveFile } from "#shared/lib";
import { attempt, Toasts } from "#shared/toast";

/** Adds what is missing, then shows it. */
const bringBack = async (backup: Backup, photos: Photos): Promise<ImportResult> => {
  const here = await request<Goal[]>("GET", "/goals");
  for (const id of BackupFile.photosToSend(backup, here)) {
    const image = photos.get(id);
    if (image) await request("PUT", `/photos/${id}`, new Blob([image], { type: "image/jpeg" }));
  }
  const result = await request<ImportResult>("POST", "/goals/import", backup);
  await goalsCollection.utils.refetch();
  Toasts.show(result.added === 0 ? strings.t("nothingNew") : strings.t("added", { count: result.added }));
  return result;
};

export const BackupCommands = {
  /** Every goal and every photo, in one file on this device. */
  download: () =>
    attempt(async () => {
      const goals = await request<Goal[]>("GET", "/goals");
      const photos: Photos = new Map();
      for (const { id } of goals.flatMap((goal) => goal.photos)) {
        try {
          photos.set(id, await requestFile(`/photos/${id}`));
        } catch (error) {
          // A photo that is gone shouldn't stop the rest from being saved.
          if (!(error instanceof ApiFailure && error.code === "not_found")) throw error;
        }
      }
      const today = Day.today();
      const file = BackupFile.pack(BackupFile.make(goals, today), photos);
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
