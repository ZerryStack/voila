import { useQuery } from "@tanstack/react-query";
import type { ReminderStatus } from "@voila/types";
import { Device } from "#features/reminders/data/push-device";
import { type ReminderState, Reminders } from "#features/reminders/domain";
import { request } from "#shared/api";

export const REMINDERS = ["reminders"];

export const useReminders = () =>
  useQuery({
    queryKey: REMINDERS,
    queryFn: async (): Promise<{ state: ReminderState; publicKey: string }> => {
      const [facts, { publicKey, endpoints }] = await Promise.all([
        Device.current().facts(),
        request<ReminderStatus>("GET", "/reminders"),
      ]);
      return { state: Reminders.state(facts, endpoints), publicKey };
    },
  });
