import { beforeEach, expect, test } from "bun:test";
import { DrizzleReminderRepository } from "#features/reminders/db";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const reminders = new DrizzleReminderRepository();
const phone = (timeZone: string) => ({
  subscription: { endpoint: "https://push.example/phone", keys: { p256dh: "p", auth: "a" } },
  timeZone,
});

beforeEach(() => setupDatabase(now));

test("two pairs of keys made at the same moment leave one", async () => {
  const pairs = ["a", "b"].map((name) => ({ publicKey: name, privateKey: name }));
  const [first, second] = await Promise.all(pairs.map((pair) => reminders.keepKeys(pair)));
  expect(first).toEqual(second);
  expect(await reminders.keys()).toEqual(first ?? null);
});

test("a device is kept once, with its latest time zone, until it is let go", async () => {
  await reminders.subscribe(phone("America/Chicago"), now);
  await reminders.subscribe(phone("Europe/Paris"), now);
  expect(await reminders.subscriptions()).toEqual([phone("Europe/Paris")]);
  await reminders.unsubscribe(phone("").subscription.endpoint);
  expect(await reminders.subscriptions()).toEqual([]);
});
