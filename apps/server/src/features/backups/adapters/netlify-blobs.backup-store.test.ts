import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalDate } from "@voila/types";
import { NetlifyBlobsBackupStore } from "#features/backups/adapters";
import { BackupEntity } from "#features/backups/domain";
import { startBlobs } from "#testing/blobs";

let folder = "";
let blobs: Awaited<ReturnType<typeof startBlobs>>;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "voila-blobs-"));
  blobs = await startBlobs(folder);
  process.env.NETLIFY_BLOBS_CONTEXT = blobs.NETLIFY_BLOBS_CONTEXT;
});
afterAll(async () => {
  await blobs.stop();
  await rm(folder, { recursive: true, force: true });
});

test("backups come back by day, newest first", async () => {
  const store = new NetlifyBlobsBackupStore();
  const [older, newer] = ["2026-12-31", "2027-01-01"].map((day) => BackupEntity.make([], new Date(day)));
  if (!older || !newer) throw new Error();
  await store.put(older);
  await store.put(newer);
  expect(await store.days()).toEqual([LocalDate("2027-01-01"), LocalDate("2026-12-31")]);
  expect(await store.get(newer.savedOn)).toEqual(newer);
  await store.remove(newer.savedOn);
  expect(await store.get(newer.savedOn)).toBeNull();
});
