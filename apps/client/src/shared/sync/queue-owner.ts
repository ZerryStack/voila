import type { LeaderElection } from "@tanstack/offline-transactions";

const LOCK = "voila-queue";
/** How long a page waits at the start for the one before it to let go. After a reload that takes a moment. */
const PATIENCE = 1000;

/**
 * Only one tab may send the queue. The others stand in line, so when that tab closes the next one takes over, with
 * whatever was left. The library's own version gives up when the queue is taken, and never asks again.
 */
export const createQueueOwner = (): LeaderElection => {
  const listeners = new Set<(owner: boolean) => void>();
  const leaving = new AbortController();
  let owner = false;
  let letGo = () => {};
  let asked: Promise<void> | null = null;

  const become = (next: boolean): void => {
    if (owner === next) return;
    owner = next;
    for (const listener of listeners) listener(next);
  };

  const stand = (): Promise<void> =>
    new Promise((mine) => {
      navigator.locks
        .request(LOCK, { signal: leaving.signal }, () => {
          const held = new Promise<void>((resolve) => {
            letGo = resolve;
          });
          become(true);
          mine();
          return held;
        })
        .catch(() => {}); // Left the line before it was our turn.
    });

  return {
    requestLeadership: async () => {
      asked ??= stand();
      await Promise.race([asked, new Promise((resolve) => setTimeout(resolve, PATIENCE))]);
      return owner;
    },
    releaseLeadership: () => {
      leaving.abort();
      letGo();
      become(false);
    },
    isLeader: () => owner,
    onLeadershipChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
