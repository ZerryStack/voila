import { expect, test } from "bun:test";
import { StepId } from "@voila/types";
import { GoalEdit, type GoalInput } from "#features/goals/domain/goal-edit";
import { makeGoal, makeStep } from "#testing/factories";

const [join, swim] = [makeStep({ text: "Join" }), makeStep({ text: "Swim" })];
const goal = makeGoal({ title: "Swim 1 km", area: "health", counter: { done: 3, target: 12 }, steps: [join, swim] });
const same: GoalInput = { ...goal, countTo: 12 };
const between = (input: Partial<GoalInput>) => GoalEdit.between(goal, { ...same, ...input }, () => StepId("new"));
const noSteps = { added: [], renamed: [], removed: [] };

test("saving without changing anything sends nothing", () => {
  expect(between({})).toBeNull();
});

test("only the fields that changed are sent", () => {
  expect(between({ title: "Swim 2 km" })).toEqual({ changes: { title: "Swim 2 km" }, steps: noSteps });
  expect(between({ countTo: null })).toEqual({ changes: { countTo: null }, steps: noSteps });
});

test("steps are added, renamed and removed one by one", () => {
  const steps = [
    { id: swim.id, text: "Swim far" },
    { id: null, text: "Rest" },
  ];
  expect(between({ steps })).toEqual({
    changes: {},
    steps: {
      added: [{ id: StepId("new"), text: "Rest" }],
      renamed: [{ id: swim.id, text: "Swim far" }],
      removed: [join.id],
    },
  });
});
