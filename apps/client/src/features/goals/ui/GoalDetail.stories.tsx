import { expect, fn, waitFor } from "storybook/test";
import { useGoal } from "#features/goals/data";
import { GoalDetail } from "#features/goals/ui/GoalDetail";
import { ToastList } from "#shared/ui";
import preview from "#storybook/preview";
import { COUNTED, FINISHED, IN_PROGRESS, MEMORY, MockApi, pickPhoto, SOMEDAY } from "#testing";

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

export const Counted = meta.story({ args: { goal: COUNTED } });
export const Someday = meta.story({ args: { goal: SOMEDAY } });
export const ManyPhotos = meta.story({ args: { goal: MEMORY } });

export const CountingToTheEnd = meta.story({
  args: { goal: COUNTED },
  play: async ({ canvas, userEvent }) => {
    const more = await canvas.findByRole("button", { name: "Add one" });
    await userEvent.click(more);
    await userEvent.click(more);
    await canvas.findByText("You got there. Mark it as done when you're ready.");
    await expect(canvas.getByRole("status")).toHaveTextContent("12of 12");
  },
});

export const CountRefused = meta.story({
  args: { goal: COUNTED },
  beforeEach: ({ msw }) => msw.use(MockApi.refuse("post", `/goals/${COUNTED.id}/count`, "That goal isn't counted.")),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Add one" }));
    await canvas.findByText("That goal isn't counted.");
    await expect(canvas.getByRole("status")).toHaveTextContent("10of 12");
  },
});

export const StartingASomedayGoal = meta.story({
  args: { goal: SOMEDAY },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Start working on it" }));
    await canvas.findByRole("button", { name: "Keep for someday" });
  },
});

export const WritingAProgressNote = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("How is it going?"), "Ran without stopping.");
    await userEvent.click(canvas.getByRole("button", { name: "Add note" }));
    await canvas.findByText("December 12");
    await expect(canvas.getByLabelText("How is it going?")).toHaveValue("");
  },
});

export const RemovingAProgressNote = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Remove the note from December 8" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Remove note" }));
    await waitFor(() => expect(canvas.queryByText("December 8")).toBeNull());
  },
});

export const AddingPhotos = meta.story({
  args: { goal: FINISHED },
  play: async ({ canvas, userEvent }) => {
    await userEvent.upload(await canvas.findByLabelText("Add photos"), await pickPhoto());
    const added = await canvas.findByAltText(`Photo 2 of “${FINISHED.title}”`);
    // Made smaller before it was sent.
    await expect(added).toHaveAttribute("width", "1600");
  },
});

export const PhotoUnreadable = meta.story({
  args: { goal: FINISHED },
  play: async ({ canvas, userEvent }) => {
    const broken = new File(["not a picture"], "broken.jpg", { type: "image/jpeg" });
    await userEvent.upload(await canvas.findByLabelText("Add photos"), broken);
    await canvas.findByText("That photo couldn't be read. Try another one.");
  },
});

export const LookingAtAPhoto = meta.story({
  args: { goal: MEMORY },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByAltText(`Photo 1 of “${MEMORY.title}”`));
    await canvas.findByRole("button", { name: "Remove photo" });
  },
});

export const RemovingAPhoto = meta.story({
  args: { goal: MEMORY },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByAltText(`Photo 3 of “${MEMORY.title}”`));
    await userEvent.click(await canvas.findByRole("button", { name: "Remove photo" }));
    await canvas.findByRole("heading", { name: "Remove this photo?" });
    await userEvent.click(canvas.getByRole("button", { name: "Remove photo" }));
    await waitFor(() => expect(canvas.queryByAltText(`Photo 3 of “${MEMORY.title}”`)).toBeNull());
  },
});
