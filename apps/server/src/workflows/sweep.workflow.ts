import { subDays } from "date-fns";
import { inject } from "#di";
import { accessRepoToken } from "#features/access/domain";
import { BackupEntity } from "#features/backups/domain";
import { goalRepoToken } from "#features/goals/domain";
import { write } from "#shared/database";
import { clockToken } from "#shared/domain";

/**
 * Tidies up challenges and sessions that are over, which are refused by their dates anyway. Also erases goals that were
 * deleted long enough ago for the last backup of them to be gone too.
 */
export const sweep = (): Promise<{ challenges: number; sessions: number; goals: number }> =>
  write(async () => {
    const now = inject(clockToken).now();
    const over = await inject(accessRepoToken).sweep(now);
    return { ...over, goals: await inject(goalRepoToken).eraseDeleted(subDays(now, BackupEntity.KEPT)) };
  });
