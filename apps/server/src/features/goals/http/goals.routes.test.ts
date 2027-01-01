import { beforeEach, expect, test } from "bun:test";
import { goalsRoutes } from "#features/goals/http";
import { publicApp } from "#shared/http";
import { ORIGIN, setupFakes } from "#testing";

// Mounted without the session check, which access.routes.test.ts covers.
const app = publicApp().route("/goals", goalsRoutes);
beforeEach(() => void setupFakes());

const send = async (method: string, path: string, json?: unknown) => {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  const response = await app.request(`/api/goals${path}`, { method, headers, body: JSON.stringify(json) });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};
const swim = { title: " Swim 1 km ", area: "health", why: "", targetOn: "2027-03-01", steps: ["Join the pool"] };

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
