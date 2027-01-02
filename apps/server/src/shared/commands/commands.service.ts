import { RuleError } from "@voila/domain";
import type { CommandResult, SubmitCommands } from "@voila/types";
import { ZodError } from "zod";
import { inject } from "#di";
import type { CommandHandlers } from "#shared/commands/command-handlers";
import { commandLogToken } from "#shared/commands/command-log.token";
import { attemptWrite, write } from "#shared/database";
import { clockToken, DomainError } from "#shared/domain";

const clock = () => inject(clockToken);
const commandLog = () => inject(commandLogToken);

type Submitted = SubmitCommands["commands"][number];

/** An answer of no, in words for the person. Null for anything unexpected, which is worth trying again. */
const refusal = (error: unknown): Pick<Extract<CommandResult, { status: "rejected" }>, "code" | "message"> | null => {
  const saidNo = error instanceof RuleError || error instanceof DomainError;
  if (saidNo) return { code: error.code, message: error.message };
  if (error instanceof ZodError) {
    return { code: "invalid_input", message: error.issues[0]?.message ?? "Check what you entered." };
  }
  return null;
};

const runOne = (command: Submitted, handlers: CommandHandlers | undefined): Promise<CommandResult> =>
  write(async () => {
    const before = await commandLog().claim(command.id, command.type, clock().now());
    if (before) return before;
    try {
      if (!handlers) throw new RuleError("This version of Voilà can't do that. Reload and try again.");
      await attemptWrite(() => handlers.run(command));
      return { id: command.id, status: "applied" };
    } catch (error) {
      const reason = refusal(error);
      if (!reason) throw error;
      const result = { id: command.id, status: "rejected", ...reason } as const;
      await commandLog().reject(result);
      return result;
    }
  });

export const CommandsService = {
  /**
   * Runs them one after another, each in a transaction of its own together with the record that it ran. If something
   * unexpected stops the batch, what came before stays done, and the device sends the whole batch again.
   */
  run: async (commands: readonly Submitted[], features: readonly CommandHandlers[]): Promise<CommandResult[]> => {
    const results: CommandResult[] = [];
    for (const command of commands) {
      results.push(
        await runOne(
          command,
          features.find(({ types }) => types.includes(command.type)),
        ),
      );
    }
    return results;
  },
} as const;
