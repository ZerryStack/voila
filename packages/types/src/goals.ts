import { z } from "zod";
import { InstantSchema, type LocalDate, LocalDateSchema } from "#dates";
import { AreaSchema } from "#enums";
import { EntryIdSchema, FileIdSchema, GoalIdSchema, StepIdSchema } from "#ids";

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
export const PhotoSchema = PhotoSizeSchema.extend({ id: FileIdSchema });
export type Photo = z.infer<typeof PhotoSchema>;

/** The most steps one goal can have. */
export const STEP_LIMIT = 50;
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

/** A goal that is finished, so its date is there. */
export type FinishedGoal = Goal & { finishedOn: LocalDate };

/** What is different since a version. Sent to a device that already has everything up to then. */
export const GoalChangesSchema = z.object({
  version: z.number().int().min(0),
  goals: z.array(GoalSchema),
  deleted: z.array(GoalIdSchema),
});
export type GoalChanges = z.infer<typeof GoalChangesSchema>;
