import { QueryClient } from "@tanstack/react-query";
import { ApiFailure } from "#shared/api/failure";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // An answer from the server won't change by asking again. Only a lost connection is worth another try.
      retry: (count, error) => count < 2 && error instanceof ApiFailure && error.code === "offline",
    },
  },
});

const cleaners = new Set<() => void>();

/**
 * Everything the server told us lives in memory, and locking forgets it. A query marked `meta: { keep: true }` stays,
 * because whatever is showing it would never hear that it had been cleared.
 */
export const Memory = {
  onForget: (clean: () => void): void => void cleaners.add(clean),
  forget: (): void => {
    for (const clean of cleaners) clean();
    queryClient.removeQueries({ predicate: (query) => query.meta?.keep !== true });
    queryClient.getMutationCache().clear();
  },
} as const;
