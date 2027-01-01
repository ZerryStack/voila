import { type Goal, LocalDate, type PushMessage } from "@voila/types";
import { differenceInCalendarDays, parseISO } from "date-fns";

/** How many days before its target a goal gets a mention. 0 is the day itself. */
const MENTIONED = [7, 1, 0];

const WHEN: Record<number, string> = { 7: "a week to go", 1: "due tomorrow", 0: "due today" };

export const ReminderEntity = {
  WELCOME: {
    title: "Reminders are on",
    body: "You'll hear from Voilà a week before a target date, the day before, and on the day.",
    url: "/settings",
  } satisfies PushMessage,

  /** The calendar day it is in a time zone. */
  today: (now: Date, timeZone: string): LocalDate =>
    LocalDate(new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(now)),

  /** One message for everything that is due a mention today, or null on a quiet day. */
  message: (goals: readonly Goal[], today: LocalDate): PushMessage | null => {
    const due = goals
      .flatMap((goal) => {
        if (goal.finishedOn || goal.someday || !goal.targetOn) return [];
        const days = differenceInCalendarDays(parseISO(goal.targetOn), parseISO(today));
        return MENTIONED.includes(days) ? [{ goal, days }] : [];
      })
      .sort((a, b) => a.days - b.days);
    const [first] = due;
    if (!first) return null;
    if (due.length === 1)
      return { title: first.goal.title, body: capital(WHEN[first.days]), url: `/goals/${first.goal.id}` };
    return {
      title: `${due.length} goals are coming up`,
      body: due.map(({ goal, days }) => `${goal.title}: ${WHEN[days]}`).join("\n"),
      url: "/",
    };
  },
} as const;

const capital = (text = ""): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
