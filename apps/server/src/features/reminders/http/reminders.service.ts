import type { ReminderStatus, TurnOnReminders } from "@voila/types";
import { inject } from "#di";
import { type PushKeys, pushSenderToken, ReminderEntity, reminderRepoToken } from "#features/reminders/domain";
import { BusinessLogicError, clockToken } from "#shared/domain";

const keys = async (): Promise<PushKeys> => {
  const repo = inject(reminderRepoToken);
  return (await repo.keys()) ?? repo.keepKeys(inject(pushSenderToken).createKeys());
};

export const RemindersService = {
  status: async (): Promise<ReminderStatus> => {
    const { publicKey } = await keys();
    const subscriptions = await inject(reminderRepoToken).subscriptions();
    return { publicKey, endpoints: subscriptions.map(({ subscription }) => subscription.endpoint) };
  },

  /** Says hello first, so reminders are only on where one has really arrived. */
  turnOn: async (input: TurnOnReminders): Promise<void> => {
    const result = await inject(pushSenderToken).send(await keys(), input.subscription, ReminderEntity.WELCOME);
    if (result !== "sent") throw new BusinessLogicError("This device couldn't be reached. Try again in a minute.");
    await inject(reminderRepoToken).subscribe(input, inject(clockToken).now());
  },

  turnOff: (endpoint: string): Promise<void> => inject(reminderRepoToken).unsubscribe(endpoint),
} as const;
