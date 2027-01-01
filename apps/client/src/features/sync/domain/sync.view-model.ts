export interface SyncFacts {
  reachable: boolean;
  /** Whether the server would let us in. */
  session: boolean;
  waiting: number;
  /** False when nothing can be kept on this device, so what is waiting lasts only as long as the page. */
  kept: boolean;
}

/**
 * offline: nothing to do but carry on. unlock: back online, but the server wants Face ID again. sending: changes are on
 * their way. Null when there is nothing worth saying.
 */
export type SyncNotice = { kind: "offline" | "unlock" | "sending"; waiting: number; keepOpen: boolean };

export const SyncView = {
  notice: ({ reachable, session, waiting, kept }: SyncFacts): SyncNotice | null => {
    const keepOpen = waiting > 0 && !kept;
    if (!reachable) return { kind: "offline", waiting, keepOpen };
    if (!session) return { kind: "unlock", waiting, keepOpen };
    return waiting > 0 ? { kind: "sending", waiting, keepOpen } : null;
  },
} as const;
