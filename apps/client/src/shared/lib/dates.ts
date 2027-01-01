import { LocalDate } from "@voila/types";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { Clock } from "#shared/lib/clock";

/** Calendar days, in the person's own time zone. */
export const Day = {
  today: (): LocalDate => LocalDate(format(Clock.now(), "yyyy-MM-dd")),
  long: (day: LocalDate): string => format(parseISO(day), "MMMM d, yyyy"),
  month: (day: LocalDate): string => format(parseISO(day), "MMM"),
  monthName: (day: LocalDate): string => format(parseISO(day), "MMMM"),
  year: (day: LocalDate): number => Number(day.slice(0, 4)),
  /** Days from `from` to `to`. Negative when `to` is earlier. */
  between: (from: LocalDate, to: LocalDate): number => differenceInCalendarDays(parseISO(to), parseISO(from)),
} as const;
