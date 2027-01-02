import { InjectionToken } from "#di";
import type { SessionGate } from "#shared/http/session-gate.port";

export const sessionGateToken = new InjectionToken<SessionGate>("SessionGate");
