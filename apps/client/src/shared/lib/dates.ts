import { type Instant, LocalDate } from "@voila/types";
import { addYears, differenceInCalendarDays, format, isSameYear, parseISO } from "date-fns";
import { Clock } from "#shared/lib/clock";

/** Calendar days, in the person's own time zone. */
export const Day = {
  today: (): LocalDate => LocalDate(format(Clock.now(), "yyyy-MM-dd")),
  /** The day a moment fell on, where the person is. */
  of: (moment: Instant): LocalDate => LocalDate(format(parseISO(moment), "yyyy-MM-dd")),
  short: (day: LocalDate): string => format(parseISO(day), "MMM d"),
  /** Leaves out the year when it is this one. */
  near: (day: LocalDate): string => {
    const isThisYear = isSameYear(parseISO(day), Clock.now());
    return format(parseISO(day), isThisYear ? "MMMM d" : "MMMM d, yyyy");
  },
  long: (day: LocalDate): string => format(parseISO(day), "MMMM d, yyyy"),
  /** The same day in another year. February 29 becomes the 28th when it has to. */
  inYear: (day: LocalDate, year: number): LocalDate =>
    LocalDate(format(addYears(parseISO(day), year - Day.year(day)), "yyyy-MM-dd")),
  monthName: (day: LocalDate): string => format(parseISO(day), "MMMM"),
  year: (day: LocalDate): number => Number(day.slice(0, 4)),
  /** Days from `from` to `to`. Negative when `to` is earlier. */
  between: (from: LocalDate, to: LocalDate): number => differenceInCalendarDays(parseISO(to), parseISO(from)),
} as const;
