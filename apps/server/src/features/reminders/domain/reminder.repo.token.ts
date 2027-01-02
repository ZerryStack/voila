import { InjectionToken } from "#di";
import type { ReminderRepository } from "#features/reminders/domain/reminder.repo.port";

export const reminderRepoToken = new InjectionToken<ReminderRepository>("ReminderRepository");
