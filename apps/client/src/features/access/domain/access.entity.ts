import type { AccessStatus } from "@voila/types";
import { differenceInMilliseconds, parseISO } from "date-fns";

export const AccessEntity = {
  /** How long until this visit locks. Zero once it should have. Null when it isn't unlocked. */
  locksIn: (status: AccessStatus, now: Date): number | null =>
    status.state === "signed_in" && status.locksAt
      ? Math.max(0, differenceInMilliseconds(parseISO(status.locksAt), now))
      : null,

  /** Closing the passkey prompt is a choice, not a failure, and the browser reports both the same way. */
  wasCancelled: (error: unknown): boolean =>
    error instanceof Error && (error.name === "NotAllowedError" || error.name === "AbortError"),
} as const;
