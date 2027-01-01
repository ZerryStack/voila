import type { Command } from "@voila/types";
import type { ZodType } from "zod";

type HandlersFor<C extends Command> = {
  [T in C["type"]]: (command: Extract<C, { type: T }>) => Promise<void>;
};

/** What a feature exports: the commands it understands, and what it does with each. */
export interface CommandHandlers {
  /** The type of every command it handles. */
  types: readonly string[];
  /** Checks a command of one of those types, then runs it. Throws a DomainError or a RuleError to say no. */
  run(command: unknown): Promise<void>;
}

/** Leaving out a type the schema has, or adding one it hasn't, doesn't compile. */
export const defineCommands = <C extends Command>(schema: ZodType<C>, handlers: HandlersFor<C>): CommandHandlers => ({
  types: Object.keys(handlers),
  run: async (input) => {
    const command = schema.parse(input);
    await handlers[command.type as C["type"]](command as Extract<C, { type: C["type"] }>);
  },
});
