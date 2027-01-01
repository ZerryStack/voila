import { LockScreen } from "#features/access/ui/LockScreen";
import preview from "#storybook/preview";

const meta = preview.meta({ component: LockScreen });

export const Locked = meta.story({});
export const LockedDesktop = meta.story({ globals: { viewport: { value: "desktop" } } });
export const FirstSetup = meta.story({ args: { setup: true } });
export const UnsupportedBrowser = meta.story({ args: { supported: false } });

export const Offline = meta.story({ args: { offline: true } });
