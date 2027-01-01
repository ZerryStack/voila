import type { Backup, LocalDate } from "@voila/types";

/** Keeps one backup for each day, apart from the database it protects. */
export interface BackupStore {
  /** Newest first. */
  days(): Promise<LocalDate[]>;
  get(day: LocalDate): Promise<Backup | null>;
  put(backup: Backup): Promise<void>;
  remove(day: LocalDate): Promise<void>;
}
