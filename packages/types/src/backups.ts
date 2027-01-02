import { z } from "zod";
import { InstantSchema, LocalDateSchema } from "#dates";
import { AreaSchema } from "#enums";
import { CounterSchema, PHOTO_LIMIT, PhotoSchema, STEP_LIMIT } from "#goals";

/**
 * A goal as it is kept in a backup. It has no ID, because it gets a new one when it comes back. Anything added to goals
 * after the first version has a default here, so an old file can always be read.
 */
export const SavedGoalSchema = z.object({
  title: z.string().min(1).max(120),
  area: AreaSchema,
  why: z.string().max(4000),
  targetOn: LocalDateSchema.nullable(),
  finishedOn: LocalDateSchema.nullable(),
  note: z.string().max(4000),
  someday: z.boolean().default(false),
  counter: CounterSchema.nullable().default(null),
  steps: z.array(z.object({ text: z.string().max(200), done: z.boolean() })).max(STEP_LIMIT),
  entries: z.array(z.object({ writtenOn: LocalDateSchema, text: z.string().max(4000) })).default([]),
  photos: z.array(PhotoSchema).max(PHOTO_LIMIT).default([]),
  /** Also how a goal is recognized: one that is already here is left alone. */
  createdAt: InstantSchema,
});
export type SavedGoal = z.infer<typeof SavedGoalSchema>;

export const BackupSchema = z.object({
  app: z.literal("voila", "That isn't a file from Voilà."),
  savedOn: LocalDateSchema,
  goals: z.array(SavedGoalSchema).max(5000),
});
export type Backup = z.infer<typeof BackupSchema>;

export const ImportResultSchema = z.object({ added: z.number().int(), skipped: z.number().int() });
export type ImportResult = z.infer<typeof ImportResultSchema>;
