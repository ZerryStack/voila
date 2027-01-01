import { InjectionToken } from "#di";
import type { GoalRepository } from "#features/goals/domain/goal-repo";

export const goalRepoToken = new InjectionToken<GoalRepository>("GoalRepository");
