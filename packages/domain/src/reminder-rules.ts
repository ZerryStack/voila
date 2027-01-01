import type { Goal, LocalDate } from "@voila/types";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { GoalStatus } from "#goal-status";

/** How many days before its target a goal gets a mention. 0 is the day itself. */
const DAYS_BEFORE = [7, 1, 0] as const;
/** Words for these are keyed by it, so adding a day doesn't compile until it has some. */
export type ReminderDay = (typeof DAYS_BEFORE)[number];

export const ReminderRules = {
  DAYS_BEFORE,

  /** How close a goal is to its target, if that is worth a mention today. */
  due: (goal: Goal, today: LocalDate): ReminderDay | null => {
    if (!GoalStatus.isInProgress(goal) || !goal.targetOn) return null;
    const left = differenceInCalendarDays(parseISO(goal.targetOn), parseISO(today));
    return DAYS_BEFORE.find((days) => days === left) ?? null;
  },
} as const;
