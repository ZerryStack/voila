import type { PushMessage, PushSubscription } from "@voila/types";
import type { PushKeys } from "#features/reminders/domain/reminder-repo.port";

/** gone: the device will never listen there again. failed: it may work another time. */
export type PushResult = "sent" | "gone" | "failed";

export interface PushSender {
  createKeys(): PushKeys;
  send(keys: PushKeys, to: PushSubscription, message: PushMessage): Promise<PushResult>;
}
