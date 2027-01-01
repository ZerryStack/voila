import { expect } from "storybook/test";
import { AccessGate } from "#features/access/ui/AccessGate";
import { request } from "#shared/api";
import preview from "#storybook/preview";
import { MockApi } from "#testing";

const meta = preview.meta({
  component: AccessGate,
  args: { children: <p className="p-6">Only the owner sees this.</p> },
});

export const SignedIn = meta.story({});
export const Unreachable = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.offline("/access")),
});
/** Any call the server answers with 401 brings the lock back. */
export const SessionEnds = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.signOut("get", "/goals")),
  play: async ({ canvas }) => {
    await canvas.findByText("Only the owner sees this.");
    await request("GET", "/goals").catch(() => {});
    await canvas.findByRole("button", { name: "Unlock with Face ID" });
    await expect(canvas.queryByText("Only the owner sees this.")).toBeNull();
  },
});
