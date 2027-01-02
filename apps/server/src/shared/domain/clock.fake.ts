import type { Clock } from "#shared/domain/clock.port";

export class FakeClock implements Clock {
  constructor(public time: Date) {}
  now(): Date {
    return this.time;
  }
}
