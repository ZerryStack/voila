import type { PushMessage, PushSubscription } from "@voila/types";
import type { PushResult, PushSender } from "#features/reminders/domain/push.sender.port";
import type { PushKeys } from "#features/reminders/domain/reminder.repo.port";

export class FakePushSender implements PushSender {
  readonly sent: PushMessage[] = [];
  result: PushResult = "sent";
  private pairs = 0;

  createKeys(): PushKeys {
    this.pairs += 1;
    return { publicKey: `public-${this.pairs}`, privateKey: `private-${this.pairs}` };
  }

  async send(_keys: PushKeys, _to: PushSubscription, message: PushMessage): Promise<PushResult> {
    if (this.result === "sent") this.sent.push(message);
    return this.result;
  }
}
