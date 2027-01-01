import { z } from "zod";

/** The area of life a goal belongs to. It decides the color of the goal's stone. */
export const AreaSchema = z.enum(["health", "learning", "home", "money", "work", "life"]);
export type Area = z.infer<typeof AreaSchema>;

/**
 * What a visitor sees first. needs_setup: no owner yet, so the setup code is asked for. locked: there is an owner, and
 * this visitor has no session. signed_in: a session that has not ended.
 */
export const AccessStateSchema = z.enum(["needs_setup", "locked", "signed_in"]);
export type AccessState = z.infer<typeof AccessStateSchema>;

/** How long after unlocking the site locks again. Counted from the unlock, not from the last tap. */
export const LockAfterSchema = z.enum(["15_minutes", "1_hour", "1_day"]);
export type LockAfter = z.infer<typeof LockAfterSchema>;

/**
 * Why a call failed. rule_broken carries a message written for the person; failed is everything unexpected, and says
 * nothing about the cause.
 */
export const ErrorCodeSchema = z.enum([
  "invalid_input",
  "not_signed_in",
  "not_found",
  "rule_broken",
  "wrong_origin",
  "rate_limited",
  "failed",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
