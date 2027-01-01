import { expect, test } from "bun:test";
import { FileRules } from "@voila/domain";
import { makeCommand, winCommand } from "@voila/domain/testing";
import { addDays, subDays } from "date-fns";
import { FilesService } from "#features/files/http/files.service";
import { GoalsService } from "#features/goals/http/goals.service";
import { setupFakes } from "#testing";
import { backUp } from "#workflows/backup.workflow";

const image = new Uint8Array([0xff, 0xd8, 0xff]).buffer;

test("a removed photo lasts as long as a backup has it", async () => {
  const { clock, files: photos, backups } = setupFakes();
  const win = winCommand();
  const photo = { id: FileRules.newId(clock.now()), width: 4, height: 3 };
  await GoalsService.add(win);
  await FilesService.upload(photo.id, image);
  await GoalsService.addPhoto(makeCommand("photo.add", win.goalId, { photo }));
  await backUp();
  await GoalsService.change(makeCommand("photo.remove", win.goalId, { photoId: photo.id }));

  const start = clock.now();
  for (let day = 1; day <= 29; day++) {
    clock.time = addDays(start, day);
    await backUp();
  }
  expect(await photos.list()).toEqual([photo.id]);
  clock.time = addDays(start, 30);
  expect(await backUp()).toEqual({ goals: 1, backupsRemoved: 1, filesRemoved: 1 });
  expect(await photos.list()).toEqual([]);
  expect(await backups.days()).toHaveLength(30);
});

test("a photo that has only just arrived is left alone", async () => {
  const { clock, files: photos } = setupFakes();
  await photos.put(FileRules.newId(clock.now()), image);
  await photos.put(FileRules.newId(subDays(clock.now(), 2)), image);
  expect((await backUp()).filesRemoved).toBe(1);
});
