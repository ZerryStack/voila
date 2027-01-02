import type { PushSubscription, TurnOnReminders } from "@voila/types";

export interface PushKeys {
  publicKey: string;
  privateKey: string;
}

export interface ReminderRepository {
  keys(): Promise<PushKeys | null>;
  /** Keeps the first pair it is ever given, and returns the one that is kept. */
  keepKeys(keys: PushKeys): Promise<PushKeys>;
  subscriptions(): Promise<TurnOnReminders[]>;
  subscribe(input: TurnOnReminders, now: Date): Promise<void>;
  unsubscribe(endpoint: PushSubscription["endpoint"]): Promise<void>;
}
