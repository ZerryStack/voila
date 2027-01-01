import { expect } from "storybook/test";
import { Timeline } from "#features/timeline/ui/Timeline";
import preview from "#storybook/preview";
import { FINISHED, GOALS } from "#testing";

const meta = preview.meta({ component: Timeline, args: { goals: GOALS } });

export const TwoYears = meta.story({});
export const Empty = meta.story({ args: { goals: [] } });

export const Searching = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("searchbox"), FINISHED.title);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
  },
});

export const NothingFound = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("searchbox"), "submarine");
    await canvas.findByText("Nothing matches that. Try a shorter word, or fewer filters.");
  },
});

export const Filtered = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Home" }));
    await userEvent.selectOptions(canvas.getByLabelText("Year"), "2025");
    await canvas.findByText("1 goal");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
  },
});
