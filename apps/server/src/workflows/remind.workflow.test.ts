import { beforeEach, expect, test } from "bun:test";
import { LocalDate } from "@voila/types";
import { GoalsService } from "#features/goals/http/goals.service";
import { RemindersService } from "#features/reminders/http/reminders.service";
import { setupFakes } from "#testing";
import { remind } from "#workflows/remind.workflow";

const device = {
  subscription: { endpoint: "https://push.example/phone", keys: { p256dh: "p", auth: "a" } },
  timeZone: "America/Chicago",
};
let fakes: ReturnType<typeof setupFakes>;
beforeEach(async () => {
  fakes = setupFakes();
  const targetOn = LocalDate("2027-01-02");
  await GoalsService.create({
    title: "Swim",
    area: "health",
    why: "",
    targetOn,
    someday: false,
    countTo: null,
    steps: [],
  });
});

test("with nobody listening, nothing is sent", async () => {
  expect(await remind()).toEqual({ sent: 0, gone: 0, failed: 0 });
});

test("a device hears about a goal, and is forgotten once it is gone", async () => {
  await RemindersService.turnOn(device);
  expect(await remind()).toEqual({ sent: 1, gone: 0, failed: 0 });
  expect(fakes.push.sent.at(-1)).toMatchObject({ title: "Swim", body: "Due tomorrow." });
  fakes.push.result = "gone";
  expect(await remind()).toEqual({ sent: 0, gone: 1, failed: 0 });
  expect(await fakes.reminders.subscriptions()).toEqual([]);
});
