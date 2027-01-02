import { differenceInMilliseconds, parseISO } from "date-fns";
import { z } from "zod";
import { Clock } from "#shared/lib";

const NAME = "voila:visit";
const SavedSchema = z.object({ lockMs: z.number(), locksAt: z.number().nullable() });
type Saved = z.infer<typeof SavedSchema>;

const read = (): Saved | null => {
  try {
    return SavedSchema.parse(JSON.parse(localStorage.getItem(NAME) ?? "null"));
  } catch {
    return null;
  }
};
const save = (saved: Saved): void => localStorage.setItem(NAME, JSON.stringify(saved));

/** What this device remembers about being unlocked, so the lock works the same when the server can't be reached. */
export const DeviceVisit = {
  /** How long a visit lasts. Null on a device that has never been unlocked. */
  lockMs: (): number | null => read()?.lockMs ?? null,

  /** Without a length, it keeps the one it has, or takes what is left of this visit. */
  open: (locksAt: string, lockMs?: number): void => {
    const end = parseISO(locksAt);
    const left = differenceInMilliseconds(end, Clock.now());
    save({ lockMs: lockMs ?? read()?.lockMs ?? left, locksAt: end.getTime() });
  },

  /** When it locks, if it is unlocked now. Null once it is locked or its time is up. */
  locksAt: (): string | null => {
    const end = read()?.locksAt ?? null;
    const isOpen = end !== null && end > Clock.now().getTime();
    return isOpen ? new Date(end).toISOString() : null;
  },

  close: (): void => {
    const saved = read();
    if (saved) save({ ...saved, locksAt: null });
  },
} as const;
