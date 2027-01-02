import { expect, test } from "bun:test";
import { BackupSchema, FileIdSchema, type Goal, LocalDate, type LockAfter, StepId } from "@voila/types";
import { AccessRules } from "#rules/access.rules";
import { BackupRules } from "#rules/backup.rules";
import { FileRules } from "#rules/file.rules";
import { GoalRules } from "#rules/goal.rules";
import { createCommand } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const make = (over: Partial<Goal> = {}): Goal => ({
  ...(GoalRules.apply(null, createCommand(), now) as Goal),
  ...over,
});

test.each<[LockAfter, string]>([
  ["15_minutes", "2027-01-01T12:15:00.000Z"],
  ["1_hour", "2027-01-01T13:00:00.000Z"],
  ["1_day", "2027-01-02T12:00:00.000Z"],
])("a visit that locks after %s ends at %s", (lockAfter, end) => {
  expect(AccessRules.endsAt(now, lockAfter).toISOString()).toBe(end);
  expect(AccessRules.lockMs(lockAfter)).toBe(Date.parse(end) - now.getTime());
});

test("a goal is recognized by its moment, however that is written", () => {
  const { id: _id, ...goal } = make();
  const goals = [
    { ...goal, createdAt: "2027-01-01T12:00:00Z" },
    { ...goal, createdAt: "2026-01-01T00:00:00Z" },
  ];
  const backup = BackupSchema.parse({ app: "voila", savedOn: "2027-01-01", goals });
  expect(BackupRules.missing(backup, [make()]).map(({ createdAt }) => createdAt)).toEqual(["2026-01-01T00:00:00Z"]);
});

test("a file's ID is a valid one, and remembers when it was added", () => {
  const id = FileRules.newId(now);
  expect(FileIdSchema.safeParse(id).success).toBe(true);
  expect(FileRules.addedAt(id)).toEqual(now);
});

test("a file is known by how it starts, not by what it is called", () => {
  expect(FileRules.typeOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(FileRules.typeOf(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  expect(FileRules.typeOf(new Uint8Array())).toBeNull();
});

test.each([
  [{}, "isInProgress"],
  [{ someday: true }, "isSomeday"],
  [{ finishedOn: LocalDate("2027-01-01") }, "isFinished"],
  [{ finishedOn: LocalDate("2027-01-01"), someday: true }, "isFinished"],
] as const)("a goal with %o is one thing only", (over, expected) => {
  const goal = make(over);
  const all = ["isInProgress", "isSomeday", "isFinished"] as const;
  expect(all.filter((status) => GoalRules[status](goal))).toEqual([expected]);
});

test("a backup can be read back, and holds nothing but the goals", () => {
  const steps = [{ id: StepId(crypto.randomUUID()), text: "Buy goggles", done: true }];
  const goal = Object.assign(make({ steps }), { version: 7 });
  const backup = BackupRules.make([goal], LocalDate("2027-01-01"));
  expect(BackupSchema.parse(backup)).toEqual(backup);
  const [saved] = backup.goals;
  expect(saved).not.toHaveProperty("id");
  expect(saved).not.toHaveProperty("version");
  expect(saved?.steps).toEqual([{ text: "Buy goggles", done: true }]);
});

test("there is room until the limit, and not at it", () => {
  const photo = { id: FileRules.newId(now), width: 1, height: 1 };
  expect(GoalRules.hasRoomForStep(Array(49).fill(null))).toBe(true);
  expect(GoalRules.hasRoomForStep(Array(50).fill(null))).toBe(false);
  expect(GoalRules.hasRoomForPhoto({ photos: Array(5).fill(photo) })).toBe(true);
  expect(GoalRules.hasRoomForPhoto({ photos: Array(6).fill(photo) })).toBe(false);
});
