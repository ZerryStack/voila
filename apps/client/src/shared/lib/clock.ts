let frozen: Date | null = null;

/** The one place the client reads the time, so stories and tests can stop it. */
export const Clock = {
  now: (): Date => (frozen ? new Date(frozen) : new Date()),
  freeze: (at: Date | null): void => {
    frozen = at;
  },
} as const;
