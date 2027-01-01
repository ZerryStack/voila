import { HttpResponse, http } from "msw";
import { browserDevice, Device } from "#features/reminders/data";
import type { DeviceFacts } from "#features/reminders/domain";
import { ReminderSettings } from "#features/reminders/ui/ReminderSettings";
import { ToastList } from "#shared/ui";
import preview from "#storybook/preview";
import { MockApi } from "#testing";

const endpoint = "https://push.example/phone";

/** A browser under test can't get notifications, so stories bring a device of their own. */
const pretend = (over: Partial<DeviceFacts>, saysYes = true) => {
  const facts: DeviceFacts = { supported: true, appleMobile: false, permission: "default", endpoint: null, ...over };
  Device.use({
    facts: async () => ({ ...facts }),
    subscribe: async () => {
      facts.permission = saysYes ? "granted" : "denied";
      if (!saysYes) return null;
      facts.endpoint = endpoint;
      return { endpoint, keys: { p256dh: "p", auth: "a" } };
    },
    unsubscribe: async () => {
      facts.endpoint = null;
    },
  });
  return () => Device.use(browserDevice);
};

/** Remembers whether this device is on, as the server would. */
const server = () => {
  let endpoints: string[] = [];
  return [
    http.get("/api/reminders", () => HttpResponse.json({ publicKey: "key", endpoints })),
    http.put("/api/reminders", () => {
      endpoints = [endpoint];
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete("/api/reminders", () => {
      endpoints = [];
      return new HttpResponse(null, { status: 204 });
    }),
  ];
};

const meta = preview.meta({
  component: ReminderSettings,
  decorators: [
    (Story) => (
      <div className="p-6">
        <ToastList />
        <Story />
      </div>
    ),
  ],
});

export const Off = meta.story({ beforeEach: () => pretend({}) });

export const TurningOnAndOff = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(...server());
    return pretend({});
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Turn on reminders" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Turn off" }));
    await canvas.findByRole("button", { name: "Turn on reminders" });
  },
});

export const On = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(MockApi.get("/reminders", { publicKey: "key", endpoints: [endpoint] }));
    return pretend({ permission: "granted", endpoint });
  },
});

export const SaidNo = meta.story({
  beforeEach: () => pretend({}, false),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Turn on reminders" }));
    await canvas.findByText(/Notifications are blocked/);
  },
});

export const NotReached = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(MockApi.refuse("put", "/reminders", "This device couldn't be reached. Try again in a minute."));
    return pretend({});
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Turn on reminders" }));
    await canvas.findByText(/couldn't be reached/);
    await canvas.findByRole("button", { name: "Turn on reminders" });
  },
});

export const OnAnIPhoneInSafari = meta.story({ beforeEach: () => pretend({ supported: false, appleMobile: true }) });
export const Unsupported = meta.story({ beforeEach: () => pretend({ supported: false }) });
