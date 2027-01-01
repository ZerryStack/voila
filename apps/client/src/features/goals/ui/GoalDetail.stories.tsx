import { expect, fn } from "storybook/test";
import { useGoal } from "#features/goals/data";
import { GoalDetail } from "#features/goals/ui/GoalDetail";
import { ToastList } from "#shared/ui";
import preview from "#storybook/preview";
import { FINISHED, IN_PROGRESS, MockApi } from "#testing";

const NEXT = IN_PROGRESS.steps[3]?.text ?? "";

const meta = preview.meta({
  component: GoalDetail,
  args: { goal: IN_PROGRESS, onRemoved: fn() },
  // Reads the goal from the collection, so a tick shows the way it does in the app.
  render: ({ goal, ...args }) => {
    const live = useGoal(goal.id);
    return (
      <div className="flex min-h-dvh flex-col">
        <ToastList />
        {live.goal && <GoalDetail {...args} goal={live.goal} />}
      </div>
    );
  },
});

export const InProgress = meta.story({});
export const Finished = meta.story({ args: { goal: FINISHED } });

export const TickingAStep = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByLabelText(NEXT));
    await canvas.findByText("4 of 5 steps done");
  },
});

export const TickRefused = meta.story({
  beforeEach: ({ msw }) =>
    msw.use(MockApi.refuse("put", `/goals/${IN_PROGRESS.id}/steps/${IN_PROGRESS.steps[3]?.id}`, "That step is gone.")),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByLabelText(NEXT));
    await canvas.findByText("That step is gone.");
    await expect(canvas.getByLabelText(NEXT)).not.toBeChecked();
  },
});

export const Deleting = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Delete" }));
    await canvas.findByRole("heading", { name: "Delete this goal?" });
  },
});
