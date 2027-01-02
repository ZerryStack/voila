import { GoalRules, type ReminderDay, ReminderRules } from "@voila/domain";
import { type Goal, LocalDate, type PushMessage } from "@voila/types";
import { differenceInCalendarDays, parseISO } from "date-fns";

const WHEN: Record<ReminderDay, string> = { 7: "a week to go", 1: "due tomorrow", 0: "due today" };

export const ReminderEntity = {
  /** How close a goal is to its target, if that is worth a mention today. */
  due: (goal: Goal, today: LocalDate): ReminderDay | null => {
    const { targetOn } = goal;
    const hasDeadline = GoalRules.isInProgress(goal) && targetOn !== null;
    if (!hasDeadline) return null;
    const left = differenceInCalendarDays(parseISO(targetOn), parseISO(today));
    return ReminderRules.DAYS_BEFORE.find((days) => days === left) ?? null;
  },

  WELCOME: {
    title: "Reminders are on",
    body: "You'll hear from Voilà when a target date is close.",
    url: "/settings",
  } satisfies PushMessage,

  /** The calendar day it is in a time zone. */
  today: (now: Date, timeZone: string): LocalDate =>
    LocalDate(new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(now)),

  /** One message for everything that is due a mention today, or null on a quiet day. */
  message: (goals: readonly Goal[], today: LocalDate): PushMessage | null => {
    const due = goals
      .flatMap((goal) => {
        const days = ReminderEntity.due(goal, today);
        return days === null ? [] : [{ goal, days }];
      })
      .sort((a, b) => a.days - b.days);
    const [first] = due;
    if (!first) return null;
    const onlyOne = due.length === 1;
    if (onlyOne) return { title: first.goal.title, body: capital(WHEN[first.days]), url: `/goals/${first.goal.id}` };
    return {
      title: `${due.length} goals are coming up`,
      body: due.map(({ goal, days }) => `${goal.title}: ${WHEN[days]}`).join("\n"),
      url: "/",
    };
  },
} as const;

const capital = (text = ""): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
