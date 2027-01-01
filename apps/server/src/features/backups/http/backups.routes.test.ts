import { expect, test } from "bun:test";
import { BackupEntity } from "#features/backups/domain";
import { backupsRoutes } from "#features/backups/http";
import { publicApp } from "#shared/http";
import { setupFakes } from "#testing";

const app = publicApp().route("/backups", backupsRoutes);

test("backups are listed and opened by day", async () => {
  const { backups, clock } = setupFakes();
  const backup = BackupEntity.make([], clock.now());
  await backups.put(backup);
  expect(await (await app.request("/api/backups")).json()).toEqual(["2027-01-01"]);
  expect(await (await app.request("/api/backups/2027-01-01")).json()).toEqual(backup);
  expect((await app.request("/api/backups/2026-01-01")).status).toBe(404);
  expect((await app.request("/api/backups/yesterday")).status).toBe(404);
});
