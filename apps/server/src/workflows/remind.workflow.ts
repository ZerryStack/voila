import { inject } from "#di";
import { goalRepoToken } from "#features/goals/domain";
import { pushSenderToken, ReminderEntity, reminderRepoToken } from "#features/reminders/domain";
import { clockToken } from "#shared/domain";

/** Tells each device about the goals that are due a mention, and forgets devices that no longer listen. */
export const remind = async (): Promise<{ sent: number; gone: number; failed: number }> => {
  const totals = { sent: 0, gone: 0, failed: 0 };
  const repo = inject(reminderRepoToken);
  const [keys, devices] = [await repo.keys(), await repo.subscriptions()];
  if (!keys || devices.length === 0) return totals;

  const goals = await inject(goalRepoToken).list();
  for (const { subscription, timeZone } of devices) {
    const message = ReminderEntity.message(goals, ReminderEntity.today(inject(clockToken).now(), timeZone));
    if (!message) continue;
    const result = await inject(pushSenderToken).send(keys, subscription, message);
    if (result === "gone") await repo.unsubscribe(subscription.endpoint);
    totals[result] += 1;
  }
  return totals;
};
