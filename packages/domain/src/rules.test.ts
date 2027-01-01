import { expect, test } from "bun:test";
import { BackupSchema, type Goal, LocalDate, type LockAfter, PhotoIdSchema } from "@voila/types";
import { AccessRules } from "#access-rules";
import { BackupRules } from "#backup-rules";
import { GoalRules } from "#goal-rules";
import { GoalStatus } from "#goal-status";
import { PhotoRules } from "#photo-rules";
import { ReminderRules } from "#reminder-rules";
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

test.each([
  [{}, "isInProgress"],
  [{ someday: true }, "isSomeday"],
  [{ finishedOn: LocalDate("2027-01-01") }, "isFinished"],
  [{ finishedOn: LocalDate("2027-01-01"), someday: true }, "isFinished"],
] as const)("a goal with %o is one thing only", (over, expected) => {
  const goal = make(over);
  const all = ["isInProgress", "isSomeday", "isFinished"] as const;
  expect(all.filter((status) => GoalStatus[status](goal))).toEqual([expected]);
});

test("a photo's ID is a valid one, and remembers when it was added", () => {
  const id = PhotoRules.newId(now);
  expect(PhotoIdSchema.safeParse(id).success).toBe(true);
  expect(PhotoRules.addedAt(id)).toEqual(now);
});

test("only goals in progress are due, and only on the days that count", () => {
  const today = LocalDate("2027-03-10");
  const due = (day: string, over: Partial<Goal> = {}) =>
    ReminderRules.due(make({ targetOn: LocalDate(day), ...over }), today);
  expect(["2027-03-17", "2027-03-11", "2027-03-10"].map((day) => due(day))).toEqual([7, 1, 0]);
  expect(["2027-03-13", "2027-03-09"].map((day) => due(day))).toEqual([null, null]);
  expect(due("2027-03-10", { someday: true })).toBeNull();
  expect(due("2027-03-10", { finishedOn: today })).toBeNull();
});
