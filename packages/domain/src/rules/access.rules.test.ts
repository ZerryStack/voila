import { expect, test } from "bun:test";
import type { LockAfter } from "@voila/types";
import { AccessRules } from "#rules/access.rules";

const now = new Date("2027-01-01T12:00:00Z");

test.each<[LockAfter, string]>([
  ["15_minutes", "2027-01-01T12:15:00.000Z"],
  ["1_hour", "2027-01-01T13:00:00.000Z"],
  ["1_day", "2027-01-02T12:00:00.000Z"],
])("a visit that locks after %s ends at %s", (lockAfter, end) => {
  expect(AccessRules.endsAt(now, lockAfter).toISOString()).toBe(end);
  expect(AccessRules.lockMs(lockAfter)).toBe(Date.parse(end) - now.getTime());
});
