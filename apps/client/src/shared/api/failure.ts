import type { ErrorCode } from "@voila/types";

/** A call the server refused, or that never reached it. The message can be shown as it is. */
export class ApiFailure extends Error {
  constructor(
    readonly code: ErrorCode | "offline",
    message: string,
  ) {
    super(message);
  }
}
