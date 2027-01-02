import { expect, test } from "bun:test";
import { BackupRules } from "@voila/domain";
import { LocalDate } from "@voila/types";
import { BackupFile, NotABackup } from "#features/backups/domain/backup-file";
import { makeFinishedGoal, makeGoal, makePhoto } from "#testing/factories";

const savedOn = LocalDate("2026-12-12");
const text = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

test("what goes into a file comes out of it", () => {
  const photo = makePhoto();
  const backup = BackupRules.make([makeFinishedGoal({ photos: [photo] }), makeGoal()], savedOn);
  const photos = new Map([[photo.id, new Uint8Array([0xff, 0xd8, 0xff])]]);
  expect(BackupFile.unpack(BackupFile.pack(backup, photos))).toEqual({ backup, photos });
});

test("a download from before photos and notes can still be read", () => {
  const { someday: _s, counter: _c, entries: _e, photos: _p, ...old } = makeFinishedGoal();
  const { backup } = BackupFile.unpack(text({ app: "voila", savedOn, goals: [old] }));
  expect(backup.goals).toMatchObject([{ title: old.title, someday: false, counter: null, entries: [], photos: [] }]);
});

test("any other file is refused", () => {
  const PK = new Uint8Array([0x50, 0x4b, 1, 2]);
  for (const bytes of [text({ app: "other", goals: [] }), text("hello"), PK, new Uint8Array()]) {
    expect(() => BackupFile.unpack(bytes)).toThrow(NotABackup);
  }
});

test("only photos of goals that are missing are sent", () => {
  const here = makeFinishedGoal({ photos: [makePhoto()], createdAt: "2026-01-01T00:00:00.000Z" });
  const gone = makeFinishedGoal({ photos: [makePhoto()], createdAt: "2026-02-01T00:00:00.000Z" });
  const backup = BackupRules.make([here, gone], savedOn);
  expect(BackupFile.photosToSend(backup, [here])).toEqual(gone.photos.map(({ id }) => id));
});
