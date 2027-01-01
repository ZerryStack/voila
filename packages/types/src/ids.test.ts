import { expect, test } from "bun:test";
import { FileIdSchema, GoalId, GoalIdSchema, PasskeyId, PasskeyIdSchema } from "#ids";

const uuid = "3b241101-e2bb-4255-8caf-4136c566a962";

test("an ID schema accepts what it names and brands it", () => {
  const goal: GoalId = GoalIdSchema.parse(uuid);
  expect(goal).toBe(GoalId(uuid));
  expect(PasskeyIdSchema.parse(7)).toBe(PasskeyId(7));
  expect(FileIdSchema.safeParse(`1767300000000-${uuid}`).success).toBe(true);
});

test.each([0, -1, 7, "7", "", null])("a goal's ID can't be %p", (value) => {
  expect(GoalIdSchema.safeParse(value).success).toBe(false);
});
