import type { Area, Goal, LocalDate, Photo } from "@voila/types";
import { AreaInfo, type FinishedGoal, GoalEntity } from "#features/goals/domain";
import { Day } from "#shared/lib";

export interface YearReview {
  total: number;
  /** Only areas with something in them, the fullest first. */
  areas: { area: Area; count: number }[];
  /** The goals whose notes are worth reading again: the longest ones, in the order they happened. */
  remembered: FinishedGoal[];
  /** One from each goal that has any, in the order they happened. */
  photos: { goal: FinishedGoal; photo: Photo }[];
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
    const inOrder = finished.toReversed();
    const longest = new Set(
      inOrder
        .filter((goal) => goal.note !== "")
        .sort((a, b) => b.note.length - a.note.length)
        .slice(0, 3),
    );
    const years = [...new Set([thisYear, ...GoalEntity.years(goals)])].sort((a, b) => a - b);
    return {
      total: finished.length,
      areas,
      remembered: inOrder.filter((goal) => longest.has(goal)),
      photos: inOrder.flatMap((goal) => (goal.photos[0] ? [{ goal, photo: goal.photos[0] }] : [])).slice(0, 9),
      previous: years.findLast((other) => other < year) ?? null,
      next: years.find((other) => other > year) ?? null,
    };
  },

  /** The year to look back on, from December until the middle of January. Null the rest of the time. */
  toLookBackOn: (goals: readonly Goal[], today: LocalDate): number | null => {
    const [month, day] = [Number(today.slice(5, 7)), Number(today.slice(8))];
    const year = month === 12 ? Day.year(today) : month === 1 && day <= 15 ? Day.year(today) - 1 : null;
    return year !== null && GoalEntity.finishedIn(goals, year).length > 0 ? year : null;
  },
} as const;
