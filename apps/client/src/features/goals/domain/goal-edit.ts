import type { Goal, GoalCommandOf, StepId } from "@voila/types";

/** What the form holds. A step with no ID was just added. */
export interface GoalInput extends Pick<Goal, "title" | "area" | "why" | "targetOn"> {
  countTo: number | null;
  steps: { id: StepId | null; text: string }[];
}

type Edit = Pick<GoalCommandOf<"goal.edit">, "changes" | "steps">;

export const GoalEdit = {
  /**
   * Only what the person really changed, or null if that is nothing. Sending the rest along would undo what another device
   * did to it in the meantime.
   */
  between: (goal: Goal, input: GoalInput, newStepId: () => StepId): Edit | null => {
    const before = { ...goal, countTo: goal.counter?.target ?? null };
    const fields = ["title", "area", "why", "targetOn", "countTo"] as const;
    const changes = Object.fromEntries(
      fields.filter((field) => input[field] !== before[field]).map((field) => [field, input[field]]),
    );
    const texts = new Map(goal.steps.map(({ id, text }) => [id, text]));
    const kept = input.steps.flatMap(({ id, text }) => (id === null ? [] : [{ id, text }]));
    const steps = {
      added: input.steps.filter(({ id }) => id === null).map(({ text }) => ({ id: newStepId(), text })),
      renamed: kept.filter(({ id, text }) => texts.get(id) !== text),
      removed: goal.steps.map(({ id }) => id).filter((id) => !kept.some((step) => step.id === id)),
    };
    const same = Object.keys(changes).length === 0 && Object.values(steps).every(({ length }) => length === 0);
    return same ? null : { changes, steps };
  },
} as const;
