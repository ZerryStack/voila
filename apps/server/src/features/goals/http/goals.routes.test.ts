import { beforeEach, expect, test } from "bun:test";
import { createCommand } from "@voila/domain/testing";
import { PhotoEntity } from "#features/goals/domain";
import { goalsRoutes, photosRoutes } from "#features/goals/http";
import { GoalsService } from "#features/goals/http/goals.service";
import { publicApp } from "#shared/http";
import { ORIGIN, setupFakes } from "#testing";

// Mounted without the session check, which access.routes.test.ts covers.
const app = publicApp().route("/goals", goalsRoutes).route("/photos", photosRoutes);
beforeEach(() => void setupFakes());

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const address = `/api/photos/${PhotoEntity.newId(new Date("2027-01-01"))}`;
const upload = (image = JPEG, type = "image/jpeg") =>
  app.request(address, { method: "PUT", headers: { Origin: ORIGIN, "Content-Type": type }, body: image });

test("a device asks for what is new since the version it has", async () => {
  await GoalsService.add(createCommand());
  const first = await (await app.request("/api/goals")).json();
  expect(first).toMatchObject({ version: 1, goals: [{ title: "Swim 1 km" }], deleted: [] });
  expect(await (await app.request("/api/goals?after=1")).json()).toEqual({ version: 1, goals: [], deleted: [] });
  expect((await app.request("/api/goals?after=-1")).status).toBe(400);
});

test("a photo is stored, shown, and checked again without sending it twice", async () => {
  expect((await upload()).status).toBe(204);
  const shown = await app.request(address);
  expect(new Uint8Array(await shown.arrayBuffer())).toEqual(JPEG);
  expect(shown.headers.get("Cache-Control")).toBe("private, no-cache");
  const again = await app.request(address, { headers: { "If-None-Match": shown.headers.get("ETag") ?? "" } });
  expect(again.status).toBe(304);
});

test("anything but a photo of a sensible size is refused", async () => {
  expect((await upload(new TextEncoder().encode("<svg/>"))).status).toBe(409);
  expect((await upload(JPEG, "image/svg+xml")).status).toBe(400);
  expect((await upload(new Uint8Array(4_000_001))).status).toBe(413);
  expect((await app.request("/api/photos/..%2Fbackups")).status).toBe(404);
});
