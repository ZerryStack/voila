import { InjectionToken } from "#di";
import type { Clock } from "#shared/domain/clock";

export const clockToken = new InjectionToken<Clock>("Clock");
