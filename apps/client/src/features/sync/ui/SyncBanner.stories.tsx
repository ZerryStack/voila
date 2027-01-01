import { expect, fn } from "storybook/test";
import { SyncBanner } from "#features/sync/ui/SyncBanner";
import { Connection } from "#shared/api";
import { SyncStatus } from "#shared/sync";
import preview from "#storybook/preview";

const meta = preview.meta({ component: SyncBanner, args: { onUnlock: fn() } });

export const Offline = meta.story({ beforeEach: () => Connection.setReachable(false) });

export const OfflineWithChanges = meta.story({
  beforeEach: () => {
    Connection.setReachable(false);
    SyncStatus.setWaiting(3);
  },
});

export const BackOnline = meta.story({
  beforeEach: () => {
    Connection.setSession(false);
    SyncStatus.setWaiting(3);
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Unlock to sync" }));
    await expect(args.onUnlock).toHaveBeenCalled();
  },
});

export const TakingAWhile = meta.story({
  beforeEach: () => SyncStatus.setWaiting(1),
  play: async ({ canvas }) => {
    await canvas.findByText(/Syncing 1 change/, {}, { timeout: 3000 });
  },
});

export const Refused = meta.story({
  beforeEach: async () => {
    await SyncStatus.addProblem({ id: "1", about: "Read 12 books", message: "That goal is gone." });
    await SyncStatus.addProblem({
      id: "2",
      about: "Swim 1 km",
      message: "A goal can have 6 photos. Remove one first.",
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click((await canvas.findAllByRole("button", { name: "OK" }))[1] as HTMLElement);
    await expect(canvas.getAllByRole("alert")).toHaveLength(1);
  },
});
