import { LocalDate } from "@voila/types";
import { MemoryCard } from "#features/memories/ui/MemoryCard";
import preview from "#storybook/preview";
import { GOALS, makeFinishedGoal } from "#testing";

const meta = preview.meta({
  component: MemoryCard,
  decorators: [
    (Story) => (
      <div className="p-6">
        <Story />
      </div>
    ),
  ],
});

export const WithPhoto = meta.story({ args: { goals: GOALS } });
export const NearbyDay = meta.story({
  args: { goals: [makeFinishedGoal({ finishedOn: LocalDate("2023-12-10"), area: "money" })] },
});
export const LongName = meta.story({
  args: {
    goals: [
      makeFinishedGoal({
        finishedOn: LocalDate("2024-12-12"),
        title: "Walked the whole coast path from one end to the other without skipping the boring parts",
        note: "",
      }),
    ],
  },
});
