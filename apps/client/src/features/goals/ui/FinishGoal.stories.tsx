import { FinishGoal } from "#features/goals/ui/FinishGoal";
import preview from "#storybook/preview";
import { FINISHED, GOALS, IN_PROGRESS } from "#testing";

const meta = preview.meta({
  component: FinishGoal,
  args: { goal: IN_PROGRESS, goals: GOALS },
  decorators: [
    (Story) => (
      <div className="flex min-h-dvh flex-col">
        <Story />
      </div>
    ),
  ],
});

export const Asking = meta.story({});
export const ChangingIt = meta.story({ args: { goal: FINISHED } });

export const Placed = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Your note"), "40 lengths. Slow and steady.");
    await userEvent.click(canvas.getByRole("button", { name: "Place the stone" }));
    await canvas.findByText("Voilà. That makes 8 in 2026.");
  },
});

export const FirstOfTheYear = meta.story({
  args: { goals: [IN_PROGRESS] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Place the stone" }));
    await canvas.findByText("Voilà. Your first of 2026.");
  },
});
