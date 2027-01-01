import { z } from "zod";
import { InstantSchema, LocalDateSchema } from "#dates";
import { AreaSchema } from "#enums";
import { EntryIdSchema, GoalIdSchema, PhotoIdSchema, StepIdSchema } from "#ids";

const title = z.string().trim().min(1, "Give the goal a name.").max(120, "Keep the name under 120 characters.");
const longText = z.string().trim().max(4000, "Keep this under 4,000 characters.");
const stepText = z
  .string()
  .trim()
  .min(1, "Write the step, or remove it.")
  .max(200, "Keep a step under 200 characters.");

export const StepSchema = z.object({ id: StepIdSchema, text: z.string(), done: z.boolean() });
export type Step = z.infer<typeof StepSchema>;

/** A goal that is reached by counting, like 12 books. `done` may pass `target`. */
export const CounterSchema = z.object({ done: z.number().int().min(0), target: z.number().int().min(1) });
export type Counter = z.infer<typeof CounterSchema>;

/** A note on how a goal is going, on the day it is about. */
export const EntrySchema = z.object({ id: EntryIdSchema, writtenOn: LocalDateSchema, text: z.string() });
export type Entry = z.infer<typeof EntrySchema>;

/** Its size is known before it loads, so the page doesn't jump. */
export const PhotoSizeSchema = z.object({
  width: z.coerce.number().int().min(1).max(10_000),
  height: z.coerce.number().int().min(1).max(10_000),
});
export type PhotoSize = z.infer<typeof PhotoSizeSchema>;
export const PhotoSchema = PhotoSizeSchema.extend({ id: PhotoIdSchema });
export type Photo = z.infer<typeof PhotoSchema>;

/** The most photos one goal can have. */
export const PHOTO_LIMIT = 6;

/** A goal is finished when finishedOn is set. Until then it is in progress, or kept for someday. */
export const GoalSchema = z.object({
  id: GoalIdSchema,
  title: z.string(),
  area: AreaSchema,
  why: z.string(),
  targetOn: LocalDateSchema.nullable(),
  finishedOn: LocalDateSchema.nullable(),
  note: z.string(),
  someday: z.boolean(),
  counter: CounterSchema.nullable(),
  steps: z.array(StepSchema),
  /** Oldest first. */
  entries: z.array(EntrySchema),
  photos: z.array(PhotoSchema),
  createdAt: InstantSchema,
});
export type Goal = z.infer<typeof GoalSchema>;

const countTo = z
  .number("Enter a whole number.")
  .int("Enter a whole number.")
  .min(2, "Count to at least 2.")
  .max(100_000, "Count to 100,000 at most.");

/** A goal I am working on, or might one day. */
export const CreateGoalSchema = z.object({
  title,
  area: AreaSchema,
  why: longText,
  targetOn: LocalDateSchema.nullable(),
  someday: z.boolean(),
  /** What a counted goal counts to. Null for any other. */
  countTo: countTo.nullable(),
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
export const UpdateGoalSchema = CreateGoalSchema.omit({ someday: true }).extend({
  steps: z.array(z.object({ id: StepIdSchema.nullable(), text: stepText })).max(50, "Keep it to 50 steps."),
});
export type UpdateGoal = z.infer<typeof UpdateGoalSchema>;

export const SetStepSchema = z.object({ done: z.boolean() });
export type SetStep = z.infer<typeof SetStepSchema>;

export const SetSomedaySchema = z.object({ someday: z.boolean() });
export type SetSomeday = z.infer<typeof SetSomedaySchema>;

/** A change, not a total, so that two taps at once both count. */
export const AddCountSchema = z.object({ by: z.number().int().min(-1000).max(1000) });
export type AddCount = z.infer<typeof AddCountSchema>;

export const AddEntrySchema = z.object({
  writtenOn: LocalDateSchema,
  text: longText.min(1, "Write something first."),
});
export type AddEntry = z.infer<typeof AddEntrySchema>;
