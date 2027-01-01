/** A rule said no. The message is written for the person, on whichever side found out first. */
export class RuleError extends Error {
  constructor(
    message: string,
    readonly code: "rule_broken" | "not_found" = "rule_broken",
  ) {
    super(message);
  }
}
