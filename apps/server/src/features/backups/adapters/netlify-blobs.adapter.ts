import { getStore } from "@netlify/blobs";
import { type Backup, BackupSchema, type LocalDate, LocalDateSchema } from "@voila/types";
import type { BackupStore } from "#features/backups/domain";

export class NetlifyBlobsBackupStore implements BackupStore {
  private get store() {
    return getStore({ name: "backups", consistency: "strong" });
  }

  async days(): Promise<LocalDate[]> {
    const { blobs } = await this.store.list();
    return blobs
      .map(({ key }) => LocalDateSchema.parse(key))
      .sort()
      .reverse();
  }

  async get(day: LocalDate): Promise<Backup | null> {
    const saved = await this.store.get(day, { type: "json" });
    return saved === null ? null : BackupSchema.parse(saved);
  }

  async put(backup: Backup): Promise<void> {
    await this.store.setJSON(backup.savedOn, backup);
  }

  async remove(day: LocalDate): Promise<void> {
    await this.store.delete(day);
  }
}
