import type { Backup, LocalDate } from "@voila/types";
import { inject } from "#di";
import { backupStoreToken } from "#features/backups/domain";
import { EntityNotFoundError } from "#shared/domain";

const backupStore = () => inject(backupStoreToken);

export const BackupsService = {
  days: (): Promise<LocalDate[]> => backupStore().days(),
  get: async (day: LocalDate): Promise<Backup> => {
    const backup = await backupStore().get(day);
    if (!backup) throw new EntityNotFoundError("That backup is gone.");
    return backup;
  },
} as const;
