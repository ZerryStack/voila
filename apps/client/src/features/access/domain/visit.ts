import type { AccessStatus } from "@voila/types";

/**
 * Where this visit stands. The server and this device can disagree, because Face ID opens what is kept here without a
 * connection.
 *
 * live: the server knows us. none: it answered, and wants Face ID again. unreachable: it hasn't answered.
 */
export interface Visit extends AccessStatus {
  session: "live" | "none" | "unreachable";
}
