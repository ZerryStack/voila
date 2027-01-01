import { queryCollectionOptions } from "@tanstack/query-db-collection";
import { createCollection } from "@tanstack/react-db";
import type { QueryClient } from "@tanstack/react-query";
import type { Goal } from "@voila/types";
import type { Request } from "#shared/api";

/**
 * Every goal, loaded once and shared by every screen. Changing a step's tick with `update` shows at once and rolls back
 * if the server refuses. Everything else goes through a command, which waits for the server and then writes its answer.
 */
export const createGoalsCollection = (queryClient: QueryClient, request: Request) =>
  createCollection(
    queryCollectionOptions({
      id: "goals",
      queryKey: ["goals"],
      queryClient,
      queryFn: () => request<Goal[]>("GET", "/goals"),
      getKey: (goal: Goal) => goal.id,
      onUpdate: async ({ transaction, collection }) => {
        for (const { original, modified } of transaction.mutations) {
          for (const step of modified.steps) {
            if (original.steps.find(({ id }) => id === step.id)?.done === step.done) continue;
            const saved = await request<Goal>("PUT", `/goals/${modified.id}/steps/${step.id}`, { done: step.done });
            await collection.utils.writeUpsert(saved);
          }
        }
      },
    }),
  );
