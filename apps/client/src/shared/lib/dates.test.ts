import { afterAll, beforeAll, expect, test } from "bun:test";
import { LocalDate } from "@voila/types";
import { Clock } from "#shared/lib/clock";
import { Day } from "#shared/lib/dates";

beforeAll(() => Clock.freeze(new Date(2027, 0, 1, 14, 0)));
afterAll(() => Clock.freeze(null));

test("a nearby date leaves out the year only when it is this one", () => {
  expect(Day.near(LocalDate("2027-01-15"))).toBe("January 15");
  expect(Day.near(LocalDate("2026-12-31"))).toBe("December 31, 2026");
});

test("a moment belongs to the day it was where the person is", () => {
  expect(Day.of(new Date(2027, 0, 1, 23, 30).toISOString())).toBe(LocalDate("2027-01-01"));
});
