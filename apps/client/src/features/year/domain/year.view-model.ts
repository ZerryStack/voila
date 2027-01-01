import type { Area, Goal } from "@voila/types";
import { AreaInfo, type FinishedGoal, GoalEntity } from "#features/goals/domain";

export interface YearReview {
  total: number;
  /** Only areas with something in them, the fullest first. */
  areas: { area: Area; count: number }[];
  /** The goal whose note is worth reading again: the longest one. */
  remembered: FinishedGoal | null;
  previous: number | null;
  next: number | null;
}

export const YearView = {
  build: (goals: readonly Goal[], year: number, thisYear: number): YearReview => {
    const finished = GoalEntity.finishedIn(goals, year);
    const areas = AreaInfo.all
      .map((area) => ({ area, count: finished.filter((goal) => goal.area === area).length }))
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.count - a.count);
    const noted = finished.filter((goal) => goal.note !== "").sort((a, b) => b.note.length - a.note.length);
    const years = [...new Set([thisYear, ...GoalEntity.years(goals)])].sort((a, b) => a - b);
    return {
      total: finished.length,
      areas,
      remembered: noted[0] ?? null,
      previous: years.findLast((other) => other < year) ?? null,
      next: years.find((other) => other > year) ?? null,
    };
  },
} as const;
