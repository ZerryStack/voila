import { beforeEach, describe, expect, test } from "bun:test";
import { goalsRoutes, photosRoutes } from "#features/goals/http";
import { publicApp } from "#shared/http";
import { ORIGIN, setupFakes } from "#testing";

// Mounted without the session check, which access.routes.test.ts covers.
const app = publicApp().route("/goals", goalsRoutes).route("/photos", photosRoutes);
beforeEach(() => void setupFakes());

const send = async (method: string, path: string, json?: unknown) => {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  const response = await app.request(`/api/goals${path}`, { method, headers, body: JSON.stringify(json) });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};
const swim = {
  title: " Swim 1 km ",
  area: "health",
  why: "",
  targetOn: "2027-03-01",
  steps: ["Join the pool"],
  someday: false,
  countTo: null,
};

test("a goal goes from started to finished and back", async () => {
  const { status, body: goal } = await send("POST", "", swim);
  expect(status).toBe(201);
  expect(goal).toMatchObject({ title: "Swim 1 km", finishedOn: null, steps: [{ text: "Join the pool", done: false }] });
  const ticked = await send("PUT", `/${goal.id}/steps/${goal.steps[0].id}`, { done: true });
  expect(ticked.body.steps[0].done).toBe(true);
  const done = await send("PUT", `/${goal.id}/finish`, { finishedOn: "2027-01-01", note: "Did it" });
  expect(done.body).toMatchObject({ finishedOn: "2027-01-01", note: "Did it" });
  expect((await send("DELETE", `/${goal.id}/finish`)).body.finishedOn).toBeNull();
  expect((await send("DELETE", `/${goal.id}`)).status).toBe(204);
  expect((await send("GET", "")).body).toEqual([]);
});

test("a past win arrives finished", async () => {
  const win = { title: "Ran a 10K", area: "health", finishedOn: "2026-03-08", note: "" };
  expect((await send("POST", "/wins", win)).body).toMatchObject({ finishedOn: "2026-03-08", steps: [] });
});

test("mistakes are explained in words", async () => {
  expect((await send("POST", "", { ...swim, title: "  " })).body).toEqual({
    code: "invalid_input",
    message: "Give the goal a name.",
  });
  expect((await send("POST", "", { ...swim, targetOn: "2027-02-30" })).status).toBe(400);
  const { body } = await send("POST", "", swim);
  const early = await send("PUT", `/${body.id}/finish`, { finishedOn: "2027-06-01", note: "" });
  expect(early).toMatchObject({ status: 409, body: { code: "rule_broken" } });
  for (const id of ["999", "abc", "-1"]) expect((await send("DELETE", `/${id}`)).status).toBe(404);
});

test("a goal kept for someday can be started", async () => {
  const { body: goal } = await send("POST", "", { ...swim, someday: true });
  expect(goal.someday).toBe(true);
  expect((await send("PUT", `/${goal.id}/someday`, { someday: false })).body.someday).toBe(false);
  await send("PUT", `/${goal.id}/finish`, { finishedOn: "2027-01-01", note: "" });
  expect((await send("PUT", `/${goal.id}/someday`, { someday: true })).status).toBe(409);
});

test("a counted goal goes up and down, past its target but never below zero", async () => {
  const { body: goal } = await send("POST", "", { ...swim, countTo: 2 });
  expect((await send("POST", `/${goal.id}/count`, { by: 3 })).body.counter).toEqual({ done: 3, target: 2 });
  expect((await send("POST", `/${goal.id}/count`, { by: -5 })).body.counter.done).toBe(0);
  const plain = await send("POST", "", swim);
  expect((await send("POST", `/${plain.body.id}/count`, { by: 1 })).status).toBe(409);
});

test("progress notes are added and removed, and can't be about tomorrow's tomorrow", async () => {
  const { body: goal } = await send("POST", "", swim);
  const entry = { writtenOn: "2027-01-01", text: " Ten lengths " };
  const added = await send("POST", `/${goal.id}/entries`, entry);
  expect(added.body.entries).toMatchObject([{ text: "Ten lengths" }]);
  expect((await send("POST", `/${goal.id}/entries`, { ...entry, text: " " })).status).toBe(400);
  expect((await send("POST", `/${goal.id}/entries`, { ...entry, writtenOn: "2027-01-05" })).status).toBe(409);
  const removed = await send("DELETE", `/${goal.id}/entries/${added.body.entries[0].id}`);
  expect(removed.body.entries).toEqual([]);
});

describe("photos", () => {
  const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const upload = (goalId: number, image = JPEG, type = "image/jpeg") =>
    app.request(`/api/goals/${goalId}/photos?width=40&height=30`, {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": type },
      body: image,
    });

  test("one is added, shown, checked again without sending it twice, and removed", async () => {
    const { body: goal } = await send("POST", "", swim);
    const { photos } = await (await upload(goal.id)).json();
    expect(photos).toMatchObject([{ width: 40, height: 30 }]);
    const address = `/api/photos/${photos[0].id}`;
    const shown = await app.request(address);
    expect(new Uint8Array(await shown.arrayBuffer())).toEqual(JPEG);
    expect(shown.headers.get("Cache-Control")).toBe("private, no-cache");
    const again = await app.request(address, { headers: { "If-None-Match": shown.headers.get("ETag") ?? "" } });
    expect(again.status).toBe(304);
    expect((await send("DELETE", `/${goal.id}/photos/${photos[0].id}`)).body.photos).toEqual([]);
  });

  test("anything but a photo of a sensible size is refused", async () => {
    const { body: goal } = await send("POST", "", swim);
    expect((await upload(goal.id, new TextEncoder().encode("<svg/>"))).status).toBe(409);
    expect((await upload(goal.id, JPEG, "image/svg+xml")).status).toBe(400);
    expect((await upload(goal.id, new Uint8Array(4_000_001))).status).toBe(413);
    expect((await app.request("/api/photos/..%2Fbackups")).status).toBe(404);
  });

  test("a goal has room for six", async () => {
    const { body: goal } = await send("POST", "", swim);
    for (let count = 0; count < 6; count++) expect((await upload(goal.id)).status).toBe(201);
    expect((await upload(goal.id)).status).toBe(409);
  });
});
