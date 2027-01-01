import { AccessSettings } from "#features/access/ui/AccessSettings";
import preview from "#storybook/preview";
import { MockApi, PASSKEYS } from "#testing";

const meta = preview.meta({ component: AccessSettings });

export const TwoPasskeys = meta.story({});
export const OnlyPasskey = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.get("/passkeys", PASSKEYS.slice(0, 1))),
});
export const RemovingOne = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Remove Backup passkey" }));
    await canvas.findByRole("heading", { name: "Remove this passkey?" });
  },
});
