import { z } from "zod";
import { InstantSchema } from "#dates";
import { ErrorCodeSchema } from "#enums";
import { CommandIdSchema } from "#ids";

/**
 * What every command carries. Its ID is made once, on the device, and stays the same however often it is sent, which is
 * how the server knows one it has already run.
 */
export const commandBase = { id: CommandIdSchema, issuedAt: InstantSchema };

export interface Command {
  id: z.infer<typeof CommandIdSchema>;
  issuedAt: string;
  type: string;
}

/**
 * A batch, in the order things happened. Only the envelope is checked here. The feature that owns a type checks the rest,
 * so that one command nobody understands can't hold up the others.
 */
export const SubmitCommandsSchema = z.object({
  commands: z
    .array(z.looseObject({ id: CommandIdSchema, type: z.string().min(1).max(60) }))
    .min(1)
    .max(50),
});
export type SubmitCommands = z.infer<typeof SubmitCommandsSchema>;

/** rejected is final: the command was understood, and the answer is no. Sending it again gives the same answer. */
export const CommandResultSchema = z.discriminatedUnion("status", [
  z.object({ id: CommandIdSchema, status: z.literal("applied") }),
  z.object({ id: CommandIdSchema, status: z.literal("rejected"), code: ErrorCodeSchema, message: z.string() }),
]);
export type CommandResult = z.infer<typeof CommandResultSchema>;

export const CommandResultsSchema = z.object({ results: z.array(CommandResultSchema) });
export type CommandResults = z.infer<typeof CommandResultsSchema>;
