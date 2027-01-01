import { expect, test } from "bun:test";
import { GoalId, GoalIdSchema } from "#ids";

test("an ID schema accepts a positive whole number and brands it", () => {
  const id: GoalId = GoalIdSchema.parse(7);
  expect(id).toBe(GoalId(7));
});

test.each([0, -1, 1.5, "7", null])("an ID schema refuses %p", (value) => {
  expect(GoalIdSchema.safeParse(value).success).toBe(false);
});
