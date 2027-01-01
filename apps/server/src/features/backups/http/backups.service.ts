import type { Backup, LocalDate } from "@voila/types";
import { inject } from "#di";
import { backupStoreToken } from "#features/backups/domain";
import { EntityNotFoundError } from "#shared/domain";

export const BackupsService = {
  days: (): Promise<LocalDate[]> => inject(backupStoreToken).days(),
  get: async (day: LocalDate): Promise<Backup> => {
    const backup = await inject(backupStoreToken).get(day);
    if (!backup) throw new EntityNotFoundError("That backup is gone.");
    return backup;
  },
} as const;
