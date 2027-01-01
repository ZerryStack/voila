import { BackupRules } from "@voila/domain";
import { type Backup, type Goal, LocalDate, type PhotoId } from "@voila/types";

export const BackupEntity = {
  /** Named by the day in UTC, which is when the schedule runs. */
  make: (goals: readonly Goal[], now: Date): Backup => ({
    app: "voila",
    savedOn: LocalDate(now.toISOString().slice(0, 10)),
    goals: goals.map(({ id: _id, ...goal }) => goal),
  }),

  /** The days to let go, given every day there is, newest first. */
  expired: (days: readonly LocalDate[]): LocalDate[] => days.slice(BackupRules.KEPT_DAYS),

  photosIn: (backup: Backup): PhotoId[] => backup.goals.flatMap(({ photos }) => photos.map(({ id }) => id)),
} as const;
