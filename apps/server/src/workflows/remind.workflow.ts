import { inject } from "#di";
import { goalRepoToken } from "#features/goals/domain";
import { pushSenderToken, ReminderEntity, reminderRepoToken } from "#features/reminders/domain";
import { clockToken } from "#shared/domain";

const goalRepo = () => inject(goalRepoToken);
const clock = () => inject(clockToken);
const pushSender = () => inject(pushSenderToken);
const reminderRepo = () => inject(reminderRepoToken);

/** Tells each device about the goals that are due a mention, and forgets devices that no longer listen. */
export const remind = async (): Promise<{ sent: number; gone: number; failed: number }> => {
  const totals = { sent: 0, gone: 0, failed: 0 };
  const [keys, devices] = [await reminderRepo().keys(), await reminderRepo().subscriptions()];
  const hasListeners = keys !== null && devices.length > 0;
  if (!hasListeners) return totals;

  const goals = await goalRepo().list();
  for (const { subscription, timeZone } of devices) {
    const message = ReminderEntity.message(goals, ReminderEntity.today(clock().now(), timeZone));
    if (!message) continue;
    const result = await pushSender().send(keys, subscription, message);
    if (result === "gone") await reminderRepo().unsubscribe(subscription.endpoint);
    totals[result] += 1;
  }
  return totals;
};
