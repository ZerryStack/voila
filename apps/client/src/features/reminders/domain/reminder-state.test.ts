import { expect, test } from "bun:test";
import { type DeviceFacts, Reminders } from "#features/reminders/domain/reminder-state";

const device: DeviceFacts = { supported: true, appleMobile: false, permission: "granted", endpoint: "https://push/1" };

test("reminders are on only when the server sends to this device", () => {
  expect(Reminders.state(device, ["https://push/1"])).toBe("on");
  expect(Reminders.state(device, ["https://push/2"])).toBe("off");
  expect(Reminders.state({ ...device, endpoint: null }, ["https://push/1"])).toBe("off");
});

test("when they can't be turned on, the reason is known", () => {
  expect(Reminders.state({ ...device, permission: "denied" }, [])).toBe("blocked");
  expect(Reminders.state({ ...device, supported: false }, [])).toBe("unsupported");
  expect(Reminders.state({ ...device, supported: false, appleMobile: true }, [])).toBe("add_to_home_screen");
});
