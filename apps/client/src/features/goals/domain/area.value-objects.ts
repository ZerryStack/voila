import { type Area, AreaSchema } from "@voila/types";
import { strings } from "#features/goals/language";

/** Whole class names, because Tailwind only finds the ones written out in full. */
const COLORS: Record<Area, string> = {
  health: "bg-health",
  learning: "bg-learning",
  home: "bg-home",
  money: "bg-money",
  work: "bg-work",
  life: "bg-life",
};

export const AreaInfo = {
  all: AreaSchema.options,
  label: (area: Area): string => strings.t(`area.${area}`),
  color: (area: Area): string => COLORS[area],
} as const;
