import type { Backup, LocalDate } from "@voila/types";
import type { BackupStore } from "#features/backups/domain/backup.store.port";

export class FakeBackupStore implements BackupStore {
  private readonly backups = new Map<LocalDate, Backup>();

  async days(): Promise<LocalDate[]> {
    return [...this.backups.keys()].sort().reverse();
  }

  async get(day: LocalDate): Promise<Backup | null> {
    return this.backups.get(day) ?? null;
  }

  async put(backup: Backup): Promise<void> {
    this.backups.set(backup.savedOn, backup);
  }

  async remove(day: LocalDate): Promise<void> {
    this.backups.delete(day);
  }
}
