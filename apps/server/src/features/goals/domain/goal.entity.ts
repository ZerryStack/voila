import {
  type CreateGoal,
  type FinishGoal,
  type Goal,
  LocalDate,
  type LogWin,
  type StepId,
  type UpdateGoal,
} from "@voila/types";
import { addDays } from "date-fns";
import type { GoalDraft } from "#features/goals/domain/goal-repo";
import { BusinessLogicError, EntityNotFoundError } from "#shared/domain";

export const GoalEntity = {
  isFinished: (goal: Pick<Goal, "finishedOn">): boolean => goal.finishedOn !== null,

  /** The latest day it can be anywhere on Earth. The server knows its own time, not the person's. */
  latestToday: (now: Date): LocalDate => LocalDate(addDays(now, 1).toISOString().slice(0, 10)),

  create: (input: CreateGoal, now: Date): GoalDraft => ({
    ...input,
    steps: input.steps.map((text) => ({ id: null, text, done: false })),
    finishedOn: null,
    note: "",
    createdAt: now.toISOString(),
  }),

  /** Something already done. It follows the same rules as any other finish. */
  logWin: (input: LogWin, now: Date): GoalDraft => {
    const { title, area, ...finish } = input;
    return GoalEntity.finish(GoalEntity.create({ title, area, why: "", targetOn: null, steps: [] }, now), finish, now);
  },

  /** Steps never decide this: a goal can be finished with steps still open. Finishing again changes the date and note. */
  finish: <T extends GoalDraft>(goal: T, input: FinishGoal, now: Date): T => {
    if (input.finishedOn > GoalEntity.latestToday(now)) {
      throw new BusinessLogicError("That day hasn't happened yet. Pick today or earlier.");
    }
    return { ...goal, finishedOn: input.finishedOn, note: input.note };
  },

  /** Back to in progress. The note stays, in case it was finished by mistake. */
  reopen: <T extends GoalDraft>(goal: T): T => ({ ...goal, finishedOn: null }),

  update: (goal: Goal, input: UpdateGoal): GoalDraft => {
    const steps = input.steps.map(({ id, text }) => {
      const existing = id === null ? undefined : goal.steps.find((step) => step.id === id);
      if (id !== null && !existing) throw new EntityNotFoundError("One of those steps is gone. Reload and try again.");
      return { id, text, done: existing?.done ?? false };
    });
    if (
      new Set(input.steps.flatMap(({ id }) => id ?? [])).size !== input.steps.filter(({ id }) => id !== null).length
    ) {
      throw new BusinessLogicError("A step can only be listed once.");
    }
    return { ...goal, ...input, steps };
  },

  setStep: (goal: Goal, stepId: StepId, done: boolean): Goal => {
    if (!goal.steps.some((step) => step.id === stepId)) throw new EntityNotFoundError("That step is gone.");
    return { ...goal, steps: goal.steps.map((step) => (step.id === stepId ? { ...step, done } : step)) };
  },
} as const;
