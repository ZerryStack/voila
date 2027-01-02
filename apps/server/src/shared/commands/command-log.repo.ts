import type { CommandId, CommandResult } from "@voila/types";
import { eq } from "drizzle-orm";
import type { CommandLog } from "#shared/commands/command-log.port";
import { commands, currentDb } from "#shared/database";

export class DrizzleCommandLog implements CommandLog {
  async claim(id: CommandId, type: string, now: Date): Promise<CommandResult | null> {
    const claimed = await currentDb()
      .insert(commands)
      .values({ id, type, receivedAt: now })
      .onConflictDoNothing()
      .returning({ id: commands.id });
    const isNew = claimed.length > 0;
    if (isNew) return null;
    const [row] = await currentDb().select().from(commands).where(eq(commands.id, id));
    if (!row) throw new Error("A claimed command is missing.");
    return row.rejectedCode
      ? { id, status: "rejected", code: row.rejectedCode, message: row.rejectedMessage ?? "" }
      : { id, status: "applied" };
  }

  async reject({ id, code, message }: Extract<CommandResult, { status: "rejected" }>): Promise<void> {
    await currentDb().update(commands).set({ rejectedCode: code, rejectedMessage: message }).where(eq(commands.id, id));
  }
}
