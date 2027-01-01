import { SomedayList } from "#features/goals/ui/SomedayList";
import preview from "#storybook/preview";
import { GOALS } from "#testing";

const meta = preview.meta({
  component: SomedayList,
  args: { goals: GOALS },
  decorators: [
    (Story) => (
      <div className="p-6">
        <Story />
      </div>
    ),
  ],
});

export const Ideas = meta.story({});
