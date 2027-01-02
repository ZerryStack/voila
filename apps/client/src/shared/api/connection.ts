import { useSyncExternalStore } from "react";

interface State {
  /** False once a call got no answer, or an answer that the server is down. True again after the next good one. */
  reachable: boolean;
  /** Whether the server would let us in. Without a connection we can be unlocked on this device and not know. */
  session: boolean;
}

let state: State = { reachable: true, session: true };
const listeners = new Set<() => void>();
const wakers = new Set<() => void>();

const set = (change: Partial<State>): void => {
  const before = state;
  const next = { ...state, ...change };
  const same = next.reachable === before.reachable && next.session === before.session;
  if (same) return;
  state = next;
  for (const listener of listeners) listener();
  const couldSync = before.reachable && before.session;
  const isBack = Connection.canSync() && !couldSync;
  if (isBack) Connection.wake();
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether there is any point in calling the server, and a nudge for everyone waiting when there is again. */
export const Connection = {
  setReachable: (reachable: boolean): void => set({ reachable }),
  setSession: (session: boolean): void => set({ session }),
  isReachable: (): boolean => state.reachable && navigator.onLine,
  /** An attempt is worth it even when the last one failed. That is how we find out. */
  canSync: (): boolean => state.session && navigator.onLine,

  /** Calls back when it is a good moment to try: back online, back in the app, or unlocked. */
  onWake: (waker: () => void): (() => void) => {
    wakers.add(waker);
    return () => wakers.delete(waker);
  },
  wake: (): void => {
    for (const waker of wakers) waker();
  },
} as const;

export const useConnection = (): { reachable: boolean; session: boolean } => {
  const now = useSyncExternalStore(subscribe, () => state);
  return { reachable: now.reachable && navigator.onLine, session: now.session };
};

if (typeof window !== "undefined") {
  const changed = () => {
    state = { ...state };
    for (const listener of listeners) listener();
    Connection.wake();
  };
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") Connection.wake();
  });
  // A server that was down doesn't tell us when it is back.
  setInterval(() => {
    const worthAsking = !state.reachable && document.visibilityState === "visible";
    if (worthAsking) Connection.wake();
  }, 10_000);
}
