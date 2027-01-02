import { InjectionToken } from "#di";
import type { ReminderRepository } from "#features/reminders/domain/reminder.repo";

export const reminderRepoToken = new InjectionToken<ReminderRepository>("ReminderRepository");
