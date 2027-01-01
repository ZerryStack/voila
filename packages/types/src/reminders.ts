import { z } from "zod";

/** Where a browser listens for notifications, in the shape the Push API gives it. */
export const PushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
export type PushSubscription = z.infer<typeof PushSubscriptionSchema>;

const knownZone = (zone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

export const TurnOnRemindersSchema = z.object({
  subscription: PushSubscriptionSchema,
  /** So "tomorrow" means tomorrow where the person is. */
  timeZone: z.string().max(60).refine(knownZone, "That time zone isn't known."),
});
export type TurnOnReminders = z.infer<typeof TurnOnRemindersSchema>;

export const TurnOffRemindersSchema = z.object({ endpoint: z.string().max(2000) });
export type TurnOffReminders = z.infer<typeof TurnOffRemindersSchema>;

/** The key a browser needs to subscribe, and which subscriptions the server will send to. */
export const ReminderStatusSchema = z.object({ publicKey: z.string(), endpoints: z.array(z.string()) });
export type ReminderStatus = z.infer<typeof ReminderStatusSchema>;

/** What the service worker is handed. public/sw.js reads it. */
export interface PushMessage {
  title: string;
  body: string;
  url: string;
}
