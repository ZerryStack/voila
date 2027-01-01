import type { Goal, LocalDate } from "@voila/types";
import { type FinishedGoal, GoalEntity } from "#features/goals/domain";
import { Day } from "#shared/lib";

export interface Memory {
  goal: FinishedGoal;
  years: number;
  /** True on the very day, false when it was a day or so either side. */
  exact: boolean;
}

/** An exact match is rare, so a few days either side count too. */
const NEAR = 3;

export const MemoriesView = {
  /** What was finished around today in an earlier year. The day itself wins, then whatever is closest and latest. */
  pick: (goals: readonly Goal[], today: LocalDate): Memory | null => {
    const near = GoalEntity.finished(goals).flatMap((goal) => {
      // Around New Year the nearest anniversary can belong to the year before or after.
      const year = Day.year(goal.finishedOn);
      const thisYear = Day.year(today);
      const best = [thisYear - 1, thisYear, thisYear + 1]
        .map((other) => ({
          years: other - year,
          away: Math.abs(Day.between(Day.inYear(goal.finishedOn, other), today)),
        }))
        .filter(({ years, away }) => years >= 1 && away <= NEAR)
        .sort((a, b) => a.away - b.away)[0];
      return best ? [{ goal, ...best }] : [];
    });
    const [first] = near.sort((a, b) => a.away - b.away || a.years - b.years);
    return first ? { goal: first.goal, years: first.years, exact: first.away === 0 } : null;
  },
} as const;
