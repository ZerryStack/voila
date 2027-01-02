import type { CommandId, CommandResult } from "@voila/types";
import type { CommandLog } from "#shared/commands/command-log.port";

export class FakeCommandLog implements CommandLog {
  private readonly results = new Map<CommandId, CommandResult>();

  async claim(id: CommandId): Promise<CommandResult | null> {
    const before = this.results.get(id);
    if (!before) this.results.set(id, { id, status: "applied" });
    return before ?? null;
  }

  async reject(result: Extract<CommandResult, { status: "rejected" }>): Promise<void> {
    this.results.set(result.id, result);
  }
}
