import type { TurnOnReminders } from "@voila/types";
import { eq } from "drizzle-orm";
import type { PushKeys, ReminderRepository } from "#features/reminders/domain";
import { currentDb, pushKeys, pushSubscriptions } from "#shared/database";

export class DrizzleReminderRepository implements ReminderRepository {
  async keys(): Promise<PushKeys | null> {
    const [row] = await currentDb().select().from(pushKeys);
    return row ? { publicKey: row.publicKey, privateKey: row.privateKey } : null;
  }

  async keepKeys(keys: PushKeys): Promise<PushKeys> {
    await currentDb().insert(pushKeys).values(keys).onConflictDoNothing();
    return (await this.keys()) ?? keys;
  }

  async subscriptions(): Promise<TurnOnReminders[]> {
    const rows = await currentDb().select().from(pushSubscriptions);
    return rows.map(({ endpoint, p256dh, auth, timeZone }) => ({
      subscription: { endpoint, keys: { p256dh, auth } },
      timeZone,
    }));
  }

  async subscribe({ subscription: { endpoint, keys }, timeZone }: TurnOnReminders, now: Date): Promise<void> {
    await currentDb()
      .insert(pushSubscriptions)
      .values({ endpoint, ...keys, timeZone, createdAt: now })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { ...keys, timeZone } });
  }

  async unsubscribe(endpoint: string): Promise<void> {
    await currentDb().delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  }
}
