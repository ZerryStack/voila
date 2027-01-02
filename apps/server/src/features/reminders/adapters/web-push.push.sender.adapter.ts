import type { PushMessage, PushSubscription } from "@voila/types";
import { generateVAPIDKeys, sendNotification, WebPushError } from "web-push";
import { inject } from "#di";
import type { PushKeys, PushResult, PushSender } from "#features/reminders/domain";
import { configToken } from "#shared/config";

const config = () => inject(configToken);

const DAY = 24 * 60 * 60;

export class WebPushSender implements PushSender {
  createKeys(): PushKeys {
    return generateVAPIDKeys();
  }

  /** The message is encrypted for the one device. Apple, Google and Mozilla pass it on without being able to read it. */
  async send(keys: PushKeys, to: PushSubscription, message: PushMessage): Promise<PushResult> {
    try {
      const vapidDetails = { ...keys, subject: config().origin };
      await sendNotification(to, JSON.stringify(message), { vapidDetails, TTL: DAY, timeout: 8000 });
      return "sent";
    } catch (error) {
      const status = error instanceof WebPushError ? error.statusCode : 0;
      const stoppedListening = status === 404 || status === 410;
      if (stoppedListening) return "gone";
      console.error(`A notification was not sent: ${status || (error as Error).name}`);
      return "failed";
    }
  }
}
