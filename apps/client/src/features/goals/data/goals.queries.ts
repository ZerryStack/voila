import { useLiveQuery } from "@tanstack/react-db";
import type { Goal, GoalId } from "@voila/types";
import { useSyncExternalStore } from "react";
import { goalsCollection, goalsFeed } from "#features/goals/data/goals.store";

export interface GoalsState {
  goals: Goal[];
  status: "loading" | "ready" | "failed";
}

export const useGoals = (): GoalsState => {
  const { data } = useLiveQuery({ query: (q) => q.from({ goal: goalsCollection }) });
  const status = useSyncExternalStore(goalsFeed.subscribe, goalsFeed.state);
  return { goals: data ?? [], status };
};

export const useGoal = (id: GoalId): { goal: Goal | null; status: GoalsState["status"] } => {
  const { goals, status } = useGoals();
  return { goal: goals.find((goal) => goal.id === id) ?? null, status };
};
