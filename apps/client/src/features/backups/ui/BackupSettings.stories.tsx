import { expect } from "storybook/test";
import { BackupSettings } from "#features/backups/ui/BackupSettings";
import { ToastList } from "#shared/ui";
import preview from "#storybook/preview";
import { MockApi, makeFinishedGoal } from "#testing";

const meta = preview.meta({
  component: BackupSettings,
  decorators: [
    (Story) => (
      <div className="flex min-h-dvh flex-col gap-8 p-6">
        <ToastList />
        <Story />
      </div>
    ),
  ],
});

export const AMonthOfBackups = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Show all 30" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(30);
  },
});

export const NoBackupsYet = meta.story({ beforeEach: ({ msw }) => msw.use(MockApi.get("/backups", [])) });

export const Asking = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Restore December 12" }));
    await canvas.findByRole("heading", { name: "Bring back what's missing?" });
  },
});

export const Restored = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Restore December 12" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Bring back" }));
    await canvas.findByText("1 goal came back.");
  },
});

/** A file from before photos and progress notes. */
export const ImportingAnOldDownload = meta.story({
  play: async ({ canvas, userEvent }) => {
    const { entries: _entries, photos: _photos, ...old } = makeFinishedGoal({ title: "Swam the lake" });
    const file = new File([JSON.stringify({ app: "voila", savedOn: "2026-01-01", goals: [old] })], "voila.json", {
      type: "application/json",
    });
    await userEvent.upload(await canvas.findByLabelText("Import a download"), file);
    await canvas.findByText("1 goal came back.");
  },
});

export const WrongFile = meta.story({
  play: async ({ canvas, userEvent }) => {
    const file = new File(["hello"], "notes.zip", { type: "application/zip" });
    await userEvent.upload(await canvas.findByLabelText("Import a download"), file);
    await canvas.findByText("That isn't a file from Voilà.");
  },
});
