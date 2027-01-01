import type { ReminderStatus, TurnOnReminders } from "@voila/types";
import { inject } from "#di";
import { type PushKeys, pushSenderToken, ReminderEntity, reminderRepoToken } from "#features/reminders/domain";
import { BusinessLogicError, clockToken } from "#shared/domain";

const pushSender = () => inject(pushSenderToken);
const reminderRepo = () => inject(reminderRepoToken);
const clock = () => inject(clockToken);

const keys = async (): Promise<PushKeys> => {
  return (await reminderRepo().keys()) ?? reminderRepo().keepKeys(pushSender().createKeys());
};

export const RemindersService = {
  status: async (): Promise<ReminderStatus> => {
    const { publicKey } = await keys();
    const subscriptions = await reminderRepo().subscriptions();
    return { publicKey, endpoints: subscriptions.map(({ subscription }) => subscription.endpoint) };
  },

  /** Says hello first, so reminders are only on where one has really arrived. */
  turnOn: async (input: TurnOnReminders): Promise<void> => {
    const result = await pushSender().send(await keys(), input.subscription, ReminderEntity.WELCOME);
    if (result !== "sent") throw new BusinessLogicError("This device couldn't be reached. Try again in a minute.");
    await reminderRepo().subscribe(input, clock().now());
  },

  turnOff: (endpoint: string): Promise<void> => reminderRepo().unsubscribe(endpoint),
} as const;
