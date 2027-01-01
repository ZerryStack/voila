import { beforeEach, expect, test } from "bun:test";
import { createCommand } from "@voila/domain/testing";
import { goalsRoutes } from "#features/goals/http";
import { GoalsService } from "#features/goals/http/goals.service";
import { publicApp } from "#shared/http";
import { setupFakes } from "#testing";

// Mounted without the session check, which access.routes.test.ts covers.
const app = publicApp().route("/goals", goalsRoutes);
beforeEach(() => void setupFakes());

test("a device asks for what is new since the version it has", async () => {
  await GoalsService.add(createCommand());
  const first = await (await app.request("/api/goals")).json();
  expect(first).toMatchObject({ version: 1, goals: [{ title: "Swim 1 km" }], deleted: [] });
  expect(await (await app.request("/api/goals?after=1")).json()).toEqual({ version: 1, goals: [], deleted: [] });
  expect((await app.request("/api/goals?after=-1")).status).toBe(400);
});
