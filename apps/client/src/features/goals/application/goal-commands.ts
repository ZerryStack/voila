import type { CreateGoal, FinishGoal, Goal, GoalId, LogWin, StepId, UpdateGoal } from "@voila/types";
import { goalsCollection } from "#features/goals/data";
import { request } from "#shared/api";
import { Day } from "#shared/lib";
import { attempt } from "#shared/toast";

/** Writes the server's answer into the collection, so every screen shows it without asking again. */
const keep = async (goal: Goal): Promise<Goal> => {
  await goalsCollection.preload();
  await goalsCollection.utils.writeUpsert(goal);
  return goal;
};

/** What I can do with a goal. Each says so itself when it fails, and returns null. */
export const GoalCommands = {
  create: (input: CreateGoal) => attempt(async () => keep(await request<Goal>("POST", "/goals", input))),
  logWin: (input: LogWin) => attempt(async () => keep(await request<Goal>("POST", "/goals/wins", input))),
  update: (id: GoalId, input: UpdateGoal) =>
    attempt(async () => keep(await request<Goal>("PUT", `/goals/${id}`, input))),
  finish: (id: GoalId, input: FinishGoal) =>
    attempt(async () => keep(await request<Goal>("PUT", `/goals/${id}/finish`, input))),
  reopen: (id: GoalId) => attempt(async () => keep(await request<Goal>("DELETE", `/goals/${id}/finish`))),

  remove: (id: GoalId) =>
    attempt(async () => {
      await request("DELETE", `/goals/${id}`);
      await goalsCollection.utils.writeDelete(id);
      return id;
    }),

  /** Shows at once, and goes back if the server says no. */
  setStep: (id: GoalId, stepId: StepId, done: boolean) =>
    attempt(async () => {
      const change = goalsCollection.update(id, (draft) => {
        const step = draft.steps.find((candidate) => candidate.id === stepId);
        if (step) step.done = done;
      });
      await change.when("settled");
      return id;
    }),

  /** Saves every goal to a file on this device. */
  download: () =>
    attempt(async () => {
      const goals = await request<Goal[]>("GET", "/goals");
      const file = new Blob([JSON.stringify({ app: "voila", savedOn: Day.today(), goals }, null, 2)], {
        type: "application/json",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = `voila-${Day.today()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      return goals.length;
    }),
} as const;
