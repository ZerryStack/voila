import { createGoalsCollection } from "#features/goals/data/goals.collection";
import { Memory, queryClient, request } from "#shared/api";

export const goalsCollection = createGoalsCollection(queryClient, request);

// Screens that read it are on their way out, so their live queries are cleaned up along with it.
Memory.onForget(() => void goalsCollection.cleanup({ dependents: true }));
