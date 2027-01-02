import type { CommandId, CommandResult } from "@voila/types";

/** Remembers which commands have been run, and how each one ended. */
export interface CommandLog {
  /**
   * Claims a command, or returns how it ended if it was claimed before. When two requests carry the same one, the second
   * waits here until the first is finished.
   */
  claim(id: CommandId, type: string, now: Date): Promise<CommandResult | null>;
  reject(result: Extract<CommandResult, { status: "rejected" }>): Promise<void>;
}
