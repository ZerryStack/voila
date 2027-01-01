import { createCollection } from "@tanstack/react-db";
import { GoalRules } from "@voila/domain";
import { type Goal, type GoalCommand, GoalCommandSchema, type GoalId } from "@voila/types";
import { createGoalsFeed } from "#features/goals/data/goals.feed";
import { PhotoFiles } from "#features/goals/data/photo-files";
import { Memory, request } from "#shared/api";
import { Clock } from "#shared/lib";
import { CommandQueue } from "#shared/sync";

export const goalsFeed = createGoalsFeed(request);

/** Every goal: what the server has, with the changes made on this device on top until the server has those too. */
export const goalsCollection = createCollection<Goal, GoalId>({
  id: "goals",
  getKey: ({ id }) => id,
  sync: goalsFeed.sync,
});

const types = new Set<string>(GoalCommandSchema.options.map((option) => option.shape.type.value));

CommandQueue.register<GoalCommand>({
  handles: (command): command is GoalCommand => types.has(command.type),
  collection: goalsCollection,
  prepare: (command) => {
    const before = goalsCollection.get(command.goalId) ?? null;
    const after = GoalRules.apply(before, command, Clock.now());
    return () => {
      if (!before && after) goalsCollection.insert(after);
      else if (before && !after) goalsCollection.delete(before.id);
      else if (before && after) goalsCollection.update(before.id, (draft) => void Object.assign(draft, after));
    };
  },
  ahead: (command) => (command.type === "photo.add" ? PhotoFiles.send(command.photo.id) : null),
  pull: goalsFeed.pull,
  about: (command) => goalsCollection.get(command.goalId)?.title ?? ("title" in command ? command.title : ""),
});

// Screens that read it are on their way out, so their live queries are cleaned up along with it.
Memory.onForget(() => void goalsCollection.cleanup({ dependents: true }));
