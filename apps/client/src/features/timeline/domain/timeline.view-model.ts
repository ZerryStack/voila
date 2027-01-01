import type { Goal } from "@voila/types";
import { type FinishedGoal, GoalEntity } from "#features/goals/domain";
import { Day } from "#shared/lib";

export interface TimelineYear {
  year: number;
  goals: FinishedGoal[];
}

/** So that "voila" finds "Voilà". */
const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const TimelineView = {
  /** Finished goals by year, newest first. A search keeps goals whose name or note has every word in it. */
  build: (goals: readonly Goal[], search = ""): TimelineYear[] => {
    const words = plain(search).split(/\s+/).filter(Boolean);
    const found = GoalEntity.finished(goals).filter((goal) => {
      const text = plain(`${goal.title} ${goal.note}`);
      return words.every((word) => text.includes(word));
    });
    return [...Map.groupBy(found, (goal) => Day.year(goal.finishedOn))].map(([year, inYear]) => ({
      year,
      goals: inYear,
    }));
  },
} as const;
