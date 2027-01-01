import { BackupRules } from "@voila/domain";
import { subDays } from "date-fns";
import { inject } from "#di";
import { accessRepoToken } from "#features/access/domain";
import { goalRepoToken } from "#features/goals/domain";
import { write } from "#shared/database";
import { clockToken } from "#shared/domain";

const clock = () => inject(clockToken);
const accessRepo = () => inject(accessRepoToken);
const goalRepo = () => inject(goalRepoToken);

/**
 * Tidies up challenges and sessions that are over, which are refused by their dates anyway. Also erases goals that were
 * deleted long enough ago for the last backup of them to be gone too.
 */
export const sweep = (): Promise<{ challenges: number; sessions: number; goals: number }> =>
  write(async () => {
    const now = clock().now();
    const over = await accessRepo().sweep(now);
    return { ...over, goals: await goalRepo().eraseDeleted(subDays(now, BackupRules.KEPT_DAYS)) };
  });
