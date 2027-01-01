import { YearReview } from "#features/year/ui/YearReview";
import preview from "#storybook/preview";
import { BUSY_YEAR, GOALS } from "#testing";

const meta = preview.meta({
  component: YearReview,
  args: { goals: GOALS, year: 2026, thisYear: 2026 },
  decorators: [
    (Story) => (
      <div className="flex min-h-dvh flex-col">
        <Story />
      </div>
    ),
  ],
});

export const Full = meta.story({});
export const EarlierYear = meta.story({ args: { year: 2025 } });
export const Busy = meta.story({ args: { goals: BUSY_YEAR } });

export const SavingAsAnImage = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save as an image" }));
    await canvas.findByRole("button", { name: "Save image" });
  },
});
export const SavingABusyYear = meta.story({
  args: { goals: BUSY_YEAR },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save as an image" }));
    await canvas.findByRole("button", { name: "Save image" });
  },
});
