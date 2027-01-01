import type { CreateGoal, FinishGoal, Goal, GoalId, LogWin, StepId, UpdateGoal } from "@voila/types";
import { inject } from "#di";
import { type GoalDraft, GoalEntity, goalRepoToken } from "#features/goals/domain";
import { write } from "#shared/database";
import { clockToken, EntityNotFoundError } from "#shared/domain";

const change = (id: GoalId, apply: (goal: Goal) => GoalDraft): Promise<Goal> =>
  write(async () => {
    const repo = inject(goalRepoToken);
    const goal = await repo.find(id);
    if (!goal) throw new EntityNotFoundError("That goal is gone.");
    return repo.save(id, apply(goal));
  });

const now = (): Date => inject(clockToken).now();

export const GoalsService = {
  list: (): Promise<Goal[]> => inject(goalRepoToken).list(),
  create: (input: CreateGoal): Promise<Goal> =>
    write(() => inject(goalRepoToken).insert(GoalEntity.create(input, now()))),
  logWin: (input: LogWin): Promise<Goal> => write(() => inject(goalRepoToken).insert(GoalEntity.logWin(input, now()))),
  update: (id: GoalId, input: UpdateGoal): Promise<Goal> => change(id, (goal) => GoalEntity.update(goal, input)),
  setStep: (id: GoalId, stepId: StepId, done: boolean): Promise<Goal> =>
    change(id, (goal) => GoalEntity.setStep(goal, stepId, done)),
  finish: (id: GoalId, input: FinishGoal): Promise<Goal> => change(id, (goal) => GoalEntity.finish(goal, input, now())),
  reopen: (id: GoalId): Promise<Goal> => change(id, (goal) => GoalEntity.reopen(goal)),
  remove: async (id: GoalId): Promise<void> => {
    const removed = await write(() => inject(goalRepoToken).remove(id));
    if (!removed) throw new EntityNotFoundError("That goal is already gone.");
  },
} as const;
