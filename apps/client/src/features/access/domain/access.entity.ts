import type { AccessStatus, LockAfter } from "@voila/types";
import { differenceInMilliseconds, hoursToMilliseconds, minutesToMilliseconds, parseISO } from "date-fns";

const LOCK_MS: Record<LockAfter, number> = {
  "15_minutes": minutesToMilliseconds(15),
  "1_hour": hoursToMilliseconds(1),
  "1_day": hoursToMilliseconds(24),
};

export const AccessEntity = {
  /** How long a visit lasts. Needed here for when the server isn't there to say. */
  lockMs: (lockAfter: LockAfter): number => LOCK_MS[lockAfter],

  /** How long until this visit locks. Zero once it should have. Null when it isn't unlocked. */
  locksIn: (status: AccessStatus, now: Date): number | null =>
    status.state === "signed_in" && status.locksAt
      ? Math.max(0, differenceInMilliseconds(parseISO(status.locksAt), now))
      : null,

  /** Closing the passkey prompt is a choice, not a failure, and the browser reports both the same way. */
  wasCancelled: (error: unknown): boolean =>
    error instanceof Error && (error.name === "NotAllowedError" || error.name === "AbortError"),
} as const;
