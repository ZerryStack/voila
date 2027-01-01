type Listener = () => void;
const listeners = new Set<Listener>();

/** Tells whoever cares that the server no longer knows us. `access` listens, and shows the lock. */
export const SessionEnd = {
  listen: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  announce: (): void => {
    for (const listener of listeners) listener();
  },
} as const;
