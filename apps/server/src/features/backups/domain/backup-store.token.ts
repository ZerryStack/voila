import { InjectionToken } from "#di";
import type { BackupStore } from "#features/backups/domain/backup-store";

export const backupStoreToken = new InjectionToken<BackupStore>("BackupStore");
