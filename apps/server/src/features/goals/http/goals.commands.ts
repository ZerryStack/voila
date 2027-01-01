import { GoalCommandSchema } from "@voila/types";
import { GoalsService } from "#features/goals/http/goals.service";
import { defineCommands } from "#shared/commands";

const { add, addPhoto, change } = GoalsService;

/** Every command about a goal. What each one does to it is in GoalRules, which the device runs too. */
export const goalCommands = defineCommands(GoalCommandSchema, {
  "goal.create": add,
  "goal.logWin": add,
  "goal.edit": change,
  "goal.finish": change,
  "goal.reopen": change,
  "goal.setSomeday": change,
  "goal.count": change,
  "goal.delete": change,
  "step.setDone": change,
  "entry.add": change,
  "entry.remove": change,
  "photo.add": addPhoto,
  "photo.remove": change,
});
