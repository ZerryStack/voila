import { expect, test } from "bun:test";
import { AccessEntity } from "#features/access/domain/access.entity";

const now = new Date("2027-01-01T12:00:00Z");

test("a visit knows when it locks, and never counts below zero", () => {
  expect(AccessEntity.locksIn({ state: "signed_in", locksAt: "2027-01-01T12:01:00.000Z" }, now)).toBe(60_000);
  expect(AccessEntity.locksIn({ state: "signed_in", locksAt: "2027-01-01T11:00:00.000Z" }, now)).toBe(0);
  expect(AccessEntity.locksIn({ state: "locked", locksAt: null }, now)).toBeNull();
});

test("closing the prompt isn't an error", () => {
  expect(AccessEntity.wasCancelled(Object.assign(new Error("x"), { name: "NotAllowedError" }))).toBe(true);
  expect(AccessEntity.wasCancelled(new Error("x"))).toBe(false);
});
