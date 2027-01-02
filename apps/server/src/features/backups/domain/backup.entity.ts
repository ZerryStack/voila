import { BackupRules } from "@voila/domain";
import { type Backup, type FileId, LocalDate } from "@voila/types";

export const BackupEntity = {
  /** A backup is named by the day in UTC, which is when the schedule runs. */
  day: (now: Date): LocalDate => LocalDate(now.toISOString().slice(0, 10)),

  /** The days to let go, given every day there is, newest first. */
  expired: (days: readonly LocalDate[]): LocalDate[] => days.slice(BackupRules.KEPT_DAYS),

  photosIn: (backup: Backup): FileId[] => backup.goals.flatMap(({ photos }) => photos.map(({ id }) => id)),
} as const;
