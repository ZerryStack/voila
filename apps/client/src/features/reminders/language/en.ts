import type { ReminderDay } from "@voila/domain";

export const en = {
  title: "Reminders",
  text: "For a target date, you get a notification {{days}}.",
  day: { before7: "a week before", before1: "the day before", before0: "on the day" } satisfies Record<
    `before${ReminderDay}`,
    string
  >,
  turnOn: "Turn on reminders",
  turningOn: "Turning on…",
  on: "On for this device.",
  turnOff: "Turn off",
  blocked: "Notifications are blocked. Allow them for Voilà in this device's settings, then come back.",
  add_to_home_screen:
    "First add Voilà to your Home Screen: tap Share, then Add to Home Screen. Open it from there and turn on reminders here.",
  unsupported: "This browser can't show notifications.",
} as const;
