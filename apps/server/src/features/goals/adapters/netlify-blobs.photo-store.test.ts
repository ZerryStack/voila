import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NetlifyBlobsPhotoStore } from "#features/goals/adapters";
import { PhotoEntity } from "#features/goals/domain";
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

test("a photo is kept, listed and removed", async () => {
  const store = new NetlifyBlobsPhotoStore();
  const id = PhotoEntity.newId(new Date());
  const image = new Uint8Array([0xff, 0xd8, 0xff, 1]);
  await store.put(id, image.buffer);
  expect(new Uint8Array((await store.get(id)) as ArrayBuffer)).toEqual(image);
  expect(await store.list()).toEqual([id]);
  await store.remove(id);
  expect(await store.get(id)).toBeNull();
});
