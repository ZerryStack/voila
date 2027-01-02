import { z } from "zod";
import { commandBase } from "#commands";
import { LocalDateSchema } from "#dates";
import { AreaSchema } from "#enums";
import { PhotoSchema, STEP_LIMIT } from "#goals";
import { EntryIdSchema, FileIdSchema, GoalIdSchema, StepIdSchema } from "#ids";

const title = z.string().trim().min(1, "Give the goal a name.").max(120, "Keep the name under 120 characters.");
const longText = z.string().trim().max(4000, "Keep this under 4,000 characters.");
const stepText = z
  .string()
  .trim()
  .min(1, "Write the step, or remove it.")
  .max(200, "Keep a step under 200 characters.");
const countTo = z
  .number("Enter a whole number.")
  .int("Enter a whole number.")
  .min(2, "Count to at least 2.")
  .max(100_000, "Count to 100,000 at most.")
  .nullable();
const newSteps = z
  .array(z.object({ id: StepIdSchema, text: stepText }))
  .max(STEP_LIMIT, `Keep it to ${STEP_LIMIT} steps.`);

const goal = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.object({ ...commandBase, type: z.literal(type), goalId: GoalIdSchema, ...shape });

const fields = { title, area: AreaSchema, why: longText, targetOn: LocalDateSchema.nullable(), countTo };
const ending = { finishedOn: LocalDateSchema, note: longText };

/**
 * Everything that can be done to a goal. Each says what the person did, not what the goal looks like afterwards, so two
 * devices that were both offline can each have their say.
 */
export const GoalCommandSchema = z.discriminatedUnion("type", [
  goal("goal.create", { ...fields, someday: z.boolean(), steps: newSteps }),
  /** Something already done, added and finished in one go. */
  goal("goal.logWin", { title, area: AreaSchema, ...ending }),
  /** Only what was changed. Whatever is left out stays as it is, even if another device changed it meanwhile. */
  goal("goal.edit", {
    changes: z.object(fields).partial(),
    steps: z.object({ added: newSteps, renamed: newSteps, removed: z.array(StepIdSchema).max(STEP_LIMIT) }),
  }),
  /** For a finished goal, this changes its date and note. */
  goal("goal.finish", ending),
  goal("goal.reopen", {}),
  goal("goal.setSomeday", { someday: z.boolean() }),
  /** A change, not a total, so that counting on two devices adds up. */
  goal("goal.count", { by: z.number().int().min(-1000).max(1000) }),
  goal("goal.delete", {}),
  goal("step.setDone", { stepId: StepIdSchema, done: z.boolean() }),
  goal("entry.add", {
    entryId: EntryIdSchema,
    writtenOn: LocalDateSchema,
    text: longText.min(1, "Write something first."),
  }),
  goal("entry.remove", { entryId: EntryIdSchema }),
  /** The picture itself is sent before this. */
  goal("photo.add", { photo: PhotoSchema }),
  goal("photo.remove", { photoId: FileIdSchema }),
]);
export type GoalCommand = z.infer<typeof GoalCommandSchema>;
export type GoalCommandOf<T extends GoalCommand["type"]> = Extract<GoalCommand, { type: T }>;
