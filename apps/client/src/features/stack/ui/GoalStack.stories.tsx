import { GoalStack } from "#features/stack/ui/GoalStack";
import preview from "#storybook/preview";
import { BUSY_YEAR, GOALS } from "#testing";

const meta = preview.meta({ component: GoalStack, args: { goals: GOALS, year: 2026 } });

export const Seven = meta.story({});
export const Two = meta.story({ args: { year: 2025 } });
export const None = meta.story({ args: { year: 2027 } });
export const MoreThanFit = meta.story({ args: { goals: BUSY_YEAR } });
