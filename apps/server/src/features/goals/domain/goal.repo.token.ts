import { InjectionToken } from "#di";
import type { GoalRepository } from "#features/goals/domain/goal.repo.port";

export const goalRepoToken = new InjectionToken<GoalRepository>("GoalRepository");
