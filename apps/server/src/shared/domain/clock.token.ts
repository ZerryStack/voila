import { InjectionToken } from "#di";
import type { Clock } from "#shared/domain/clock.port";

export const clockToken = new InjectionToken<Clock>("Clock");
