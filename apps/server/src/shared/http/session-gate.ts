import type { Context } from "hono";
import { InjectionToken } from "#di";

/** Answers "is this request signed in?". `shared` asks, and the access feature answers. */
export interface SessionGate {
  /** Throws NotSignedInError unless the request carries a session that has not ended. */
  check(c: Context): Promise<void>;
}

export const sessionGateToken = new InjectionToken<SessionGate>("SessionGate");
