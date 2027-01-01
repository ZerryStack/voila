import { useLiveQuery } from "@tanstack/react-db";
import type { Goal, GoalId } from "@voila/types";
import { goalsCollection } from "#features/goals/data/goals.store";

export interface GoalsState {
  goals: Goal[];
  status: "loading" | "ready" | "failed";
}

export const useGoals = (): GoalsState => {
  const { data, status } = useLiveQuery({ query: (q) => q.from({ goal: goalsCollection }) });
  return { goals: data ?? [], status: status === "ready" ? "ready" : status === "error" ? "failed" : "loading" };
};

export const useGoal = (id: GoalId): { goal: Goal | null; status: GoalsState["status"] } => {
  const { goals, status } = useGoals();
  return { goal: goals.find((goal) => goal.id === id) ?? null, status };
};
