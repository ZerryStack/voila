import { z } from "zod";
import { InstantSchema, LocalDateSchema } from "#dates";
import { AreaSchema } from "#enums";
import { GoalIdSchema, StepIdSchema } from "#ids";

const title = z.string().trim().min(1, "Give the goal a name.").max(120, "Keep the name under 120 characters.");
const longText = z.string().trim().max(4000, "Keep this under 4,000 characters.");
const stepText = z
  .string()
  .trim()
  .min(1, "Write the step, or remove it.")
  .max(200, "Keep a step under 200 characters.");

export const StepSchema = z.object({ id: StepIdSchema, text: z.string(), done: z.boolean() });
export type Step = z.infer<typeof StepSchema>;

/** A goal is finished when finishedOn is set. There is no other status. */
export const GoalSchema = z.object({
  id: GoalIdSchema,
  title: z.string(),
  area: AreaSchema,
  why: z.string(),
  targetOn: LocalDateSchema.nullable(),
  finishedOn: LocalDateSchema.nullable(),
  note: z.string(),
  steps: z.array(StepSchema),
  createdAt: InstantSchema,
});
export type Goal = z.infer<typeof GoalSchema>;

/** A goal I am still working on. */
export const CreateGoalSchema = z.object({
  title,
  area: AreaSchema,
  why: longText,
  targetOn: LocalDateSchema.nullable(),
  steps: z.array(stepText).max(50, "Keep it to 50 steps."),
});
export type CreateGoal = z.infer<typeof CreateGoalSchema>;

/** How a goal ended. Sending it for a finished goal changes its date and note. */
export const FinishGoalSchema = z.object({ finishedOn: LocalDateSchema, note: longText });
export type FinishGoal = z.infer<typeof FinishGoalSchema>;

/** Something I already did, added and finished in one go. */
export const LogWinSchema = FinishGoalSchema.extend({ title, area: AreaSchema });
export type LogWin = z.infer<typeof LogWinSchema>;

/** A step with an ID keeps its tick. One without is new. One left out is removed. */
export const UpdateGoalSchema = CreateGoalSchema.extend({
  steps: z.array(z.object({ id: StepIdSchema.nullable(), text: stepText })).max(50, "Keep it to 50 steps."),
});
export type UpdateGoal = z.infer<typeof UpdateGoalSchema>;

export const SetStepSchema = z.object({ done: z.boolean() });
export type SetStep = z.infer<typeof SetStepSchema>;
