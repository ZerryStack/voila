import type { TurnOffReminders, TurnOnReminders } from "@voila/types";
import { Device, REMINDERS } from "#features/reminders/data";
import { queryClient, request } from "#shared/api";
import { attempt } from "#shared/toast";

const refresh = () => queryClient.invalidateQueries({ queryKey: REMINDERS });

export const ReminderCommands = {
  /** Null when it failed, and also when the person said no to the browser's question. */
  turnOn: async (publicKey: string) => {
    const done = await attempt(async () => {
      const subscription = await Device.current().subscribe(publicKey);
      if (!subscription) return null;
      const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
      await request("PUT", "/reminders", { subscription, timeZone } satisfies TurnOnReminders);
      return true;
    });
    await refresh();
    return done;
  },

  turnOff: async () => {
    const done = await attempt(async () => {
      const { endpoint } = await Device.current().facts();
      if (endpoint) await request("DELETE", "/reminders", { endpoint } satisfies TurnOffReminders);
      await Device.current().unsubscribe();
      return true;
    });
    await refresh();
    return done;
  },
} as const;
