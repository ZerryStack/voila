import { InProgressList } from "#features/goals/ui/InProgressList";
import preview from "#storybook/preview";
import { GOALS } from "#testing";

const meta = preview.meta({ component: InProgressList, args: { goals: GOALS }, parameters: { layout: "padded" } });

export const Several = meta.story({});
export const None = meta.story({ args: { goals: [] } });
