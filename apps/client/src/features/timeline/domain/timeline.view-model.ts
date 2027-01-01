import type { Area, FinishedGoal, Goal } from "@voila/types";
import { AreaInfo, GoalEntity } from "#features/goals/domain";
import { Day } from "#shared/lib";

export interface TimelineYear {
  year: number;
  goals: FinishedGoal[];
}

/** So that "voila" finds "Voilà". */
const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export interface TimelineFilter {
  search?: string;
  area?: Area | null;
  year?: number | null;
}

/** Everything the person wrote about a goal. */
const words = (goal: Goal): string =>
  plain([goal.title, goal.note, goal.why, ...goal.entries.map(({ text }) => text)].join(" "));

export const TimelineView = {
  /** Finished goals by year, newest first. A search keeps goals that have every word somewhere in what was written. */
  build: (goals: readonly Goal[], { search = "", area = null, year = null }: TimelineFilter = {}): TimelineYear[] => {
    const wanted = plain(search).split(/\s+/).filter(Boolean);
    const found = GoalEntity.finished(goals).filter((goal) => {
      const text = words(goal);
      const inArea = area === null || goal.area === area;
      const inYear = year === null || Day.year(goal.finishedOn) === year;
      const hasEveryWord = wanted.every((word) => text.includes(word));
      return inArea && inYear && hasEveryWord;
    });
    return [...Map.groupBy(found, (goal) => Day.year(goal.finishedOn))].map(([inYear, its]) => ({
      year: inYear,
      goals: its,
    }));
  },

  /** What there is to choose from. One area, or one year, is no choice. */
  choices: (goals: readonly Goal[]): { areas: Area[]; years: number[] } => {
    const finished = GoalEntity.finished(goals);
    const areas = AreaInfo.all.filter((area) => finished.some((goal) => goal.area === area));
    const years = GoalEntity.years(goals);
    return { areas: areas.length > 1 ? areas : [], years: years.length > 1 ? years : [] };
  },
} as const;
