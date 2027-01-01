import type { LockAfter } from "@voila/types";
import { addMilliseconds, hoursToMilliseconds, minutesToMilliseconds } from "date-fns";

const LOCK_MS: Record<LockAfter, number> = {
  "15_minutes": minutesToMilliseconds(15),
  "1_hour": hoursToMilliseconds(1),
  "1_day": hoursToMilliseconds(24),
};

/** How long a visit lasts. The server ends the session by it, and the device locks by it when there is no server. */
export const AccessRules = {
  lockMs: (lockAfter: LockAfter): number => LOCK_MS[lockAfter],

  /** Counted from the unlock, so using the app never keeps it open. */
  endsAt: (unlockedAt: Date, lockAfter: LockAfter): Date => addMilliseconds(unlockedAt, LOCK_MS[lockAfter]),
} as const;
