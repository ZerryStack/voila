import type { AccessStatus } from "@voila/types";
import { differenceInMilliseconds, parseISO } from "date-fns";

export const AccessEntity = {
  /** How long until this visit locks. Zero once it should have. Null when it isn't unlocked. */
  locksIn: ({ state, locksAt }: AccessStatus, now: Date): number | null => {
    const isOpen = state === "signed_in" && locksAt !== null;
    return isOpen ? Math.max(0, differenceInMilliseconds(parseISO(locksAt), now)) : null;
  },

  /** Closing the passkey prompt is a choice, not a failure, and the browser reports both the same way. */
  wasCancelled: (error: unknown): boolean =>
    error instanceof Error && (error.name === "NotAllowedError" || error.name === "AbortError"),
} as const;
