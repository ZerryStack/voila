import { beforeEach, expect, test } from "bun:test";
import { FileRules } from "@voila/domain";
import { filesRoutes } from "#features/files/http";
import { publicApp } from "#shared/http";
import { ORIGIN, setupFakes } from "#testing";

const app = publicApp().route("/files", filesRoutes);
beforeEach(() => void setupFakes());

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const address = `/api/files/${FileRules.newId(new Date("2027-01-01"))}`;
const upload = (bytes = JPEG) =>
  app.request(address, { method: "PUT", headers: { Origin: ORIGIN, "Content-Type": "image/jpeg" }, body: bytes });

test("a file is stored, opened, and checked again without sending it twice", async () => {
  expect((await upload()).status).toBe(204);
  const shown = await app.request(address);
  expect(new Uint8Array(await shown.arrayBuffer())).toEqual(JPEG);
  expect(shown.headers.get("Content-Type")).toBe("image/jpeg");
  expect(shown.headers.get("Cache-Control")).toBe("private, no-cache");
  const again = await app.request(address, { headers: { "If-None-Match": shown.headers.get("ETag") ?? "" } });
  expect(again.status).toBe(304);
});

test("a file that isn't allowed, or is too big, is refused", async () => {
  expect((await upload(new TextEncoder().encode("<svg/>"))).status).toBe(409);
  expect((await upload(new Uint8Array(4_000_001))).status).toBe(413);
  expect((await app.request("/api/files/..%2Fbackups")).status).toBe(404);
});
