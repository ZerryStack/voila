import type { TurnOnReminders } from "@voila/types";
import type { PushKeys, ReminderRepository } from "#features/reminders/domain/reminder-repo.port";

export class FakeReminderRepository implements ReminderRepository {
  private pair: PushKeys | null = null;
  private readonly rows = new Map<string, TurnOnReminders>();

  async keys(): Promise<PushKeys | null> {
    return this.pair;
  }

  async keepKeys(keys: PushKeys): Promise<PushKeys> {
    this.pair ??= keys;
    return this.pair;
  }

  async subscriptions(): Promise<TurnOnReminders[]> {
    return [...this.rows.values()];
  }

  async subscribe(input: TurnOnReminders): Promise<void> {
    this.rows.set(input.subscription.endpoint, input);
  }

  async unsubscribe(endpoint: string): Promise<void> {
    this.rows.delete(endpoint);
  }
}
