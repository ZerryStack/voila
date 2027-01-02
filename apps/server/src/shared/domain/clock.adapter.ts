import type { Clock } from "#shared/domain/clock.port";

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
