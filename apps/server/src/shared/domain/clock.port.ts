/** The time, as a port, so a rule about time can be tested at any time. */
export interface Clock {
  now(): Date;
}
