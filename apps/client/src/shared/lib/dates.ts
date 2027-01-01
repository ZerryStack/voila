import { type Instant, LocalDate } from "@voila/types";
import { differenceInCalendarDays, format, isSameYear, parseISO } from "date-fns";
import { Clock } from "#shared/lib/clock";

/** Calendar days, in the person's own time zone. */
export const Day = {
  today: (): LocalDate => LocalDate(format(Clock.now(), "yyyy-MM-dd")),
  /** The day a moment fell on, where the person is. */
  of: (moment: Instant): LocalDate => LocalDate(format(parseISO(moment), "yyyy-MM-dd")),
  short: (day: LocalDate): string => format(parseISO(day), "MMM d"),
  /** Leaves out the year when it is this one. */
  near: (day: LocalDate): string =>
    format(parseISO(day), isSameYear(parseISO(day), Clock.now()) ? "MMMM d" : "MMMM d, yyyy"),
  long: (day: LocalDate): string => format(parseISO(day), "MMMM d, yyyy"),
  monthName: (day: LocalDate): string => format(parseISO(day), "MMMM"),
  year: (day: LocalDate): number => Number(day.slice(0, 4)),
  /** Days from `from` to `to`. Negative when `to` is earlier. */
  between: (from: LocalDate, to: LocalDate): number => differenceInCalendarDays(parseISO(to), parseISO(from)),
} as const;
