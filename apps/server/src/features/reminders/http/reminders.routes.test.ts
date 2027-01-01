import { beforeEach, expect, test } from "bun:test";
import { remindersRoutes } from "#features/reminders/http";
import { publicApp } from "#shared/http";
import { ORIGIN, setupFakes } from "#testing";

const app = publicApp().route("/reminders", remindersRoutes);
const endpoint = "https://push.example/phone";
const phone = { subscription: { endpoint, keys: { p256dh: "p", auth: "a" } }, timeZone: "America/Chicago" };
let fakes: ReturnType<typeof setupFakes>;
beforeEach(() => {
  fakes = setupFakes();
});

const send = (method: string, json?: unknown) =>
  app.request("/api/reminders", {
    method,
    headers: { Origin: ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify(json),
  });
const status = async () => (await send("GET")).json();

test("reminders go on with a first notification, and off again", async () => {
  expect(await status()).toEqual({ publicKey: "public-1", endpoints: [] });
  expect((await send("PUT", phone)).status).toBe(204);
  expect(fakes.push.sent).toMatchObject([{ title: "Reminders are on" }]);
  expect(await status()).toEqual({ publicKey: "public-1", endpoints: [endpoint] });
  expect((await send("DELETE", { endpoint })).status).toBe(204);
  expect((await status()).endpoints).toEqual([]);
});

test("a device that can't be reached isn't kept", async () => {
  fakes.push.result = "failed";
  expect((await send("PUT", phone)).status).toBe(409);
  expect((await status()).endpoints).toEqual([]);
});

test("a time zone or an address that can't be right is refused", async () => {
  expect((await send("PUT", { ...phone, timeZone: "Mars/Base" })).status).toBe(400);
  const plain = { ...phone.subscription, endpoint: "http://push.example" };
  expect((await send("PUT", { ...phone, subscription: plain })).status).toBe(400);
});
