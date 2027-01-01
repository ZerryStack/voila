import { expect, fn, waitFor } from "storybook/test";
import { GoalForm } from "#features/goals/ui/GoalForm";
import { ToastList } from "#shared/ui";
import preview from "#storybook/preview";
import { COUNTED, IN_PROGRESS, MockApi } from "#testing";

const meta = preview.meta({
  component: GoalForm,
  args: { back: "/", onSaved: fn() },
  decorators: [
    (Story) => (
      <div className="flex min-h-dvh flex-col">
        <ToastList />
        <Story />
      </div>
    ),
  ],
});

export const WorkingOnIt = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("What is the goal?"), "Learn to play one full song on piano");
    await userEvent.click(canvas.getByLabelText("Learning"));
    await userEvent.click(canvas.getByRole("button", { name: "Add a step" }));
    await userEvent.type(canvas.getByLabelText("Step 1"), "Find a teacher");
  },
});

export const AlreadyDidIt = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByLabelText("Did it"));
    await userEvent.type(canvas.getByLabelText("What did you do?"), "Ran a 10K");
    await userEvent.click(canvas.getByRole("button", { name: "Place the stone" }));
    await waitFor(() =>
      expect(args.onSaved).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Ran a 10K", finishedOn: "2026-12-12" }),
      ),
    );
  },
});

export const Editing = meta.story({ args: { goal: IN_PROGRESS, back: "/" } });

export const Refused = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.refuse("post", "/goals", "That name is already on another goal.")),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByLabelText("What is the goal?"), "Swim 1 km");
    await userEvent.click(canvas.getByRole("button", { name: "Save goal" }));
    await canvas.findByText("That name is already on another goal.");
    await expect(canvas.getByLabelText("What is the goal?")).toHaveValue("Swim 1 km");
    await expect(args.onSaved).not.toHaveBeenCalled();
  },
});

export const Someday = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByLabelText("Someday"));
    await expect(canvas.queryByLabelText("Target date (optional)")).toBeNull();
    await userEvent.type(canvas.getByLabelText("What is the goal?"), "See the northern lights");
    await userEvent.click(canvas.getByRole("button", { name: "Save goal" }));
    await waitFor(() => expect(args.onSaved).toHaveBeenCalledWith(expect.objectContaining({ someday: true })));
  },
});

export const EditingACountedGoal = meta.story({ args: { goal: COUNTED } });
