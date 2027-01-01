import type { ErrorCode } from "@voila/types";

/** An expected failure. Its message is written for the person, so it may be shown as it is. */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;
  abstract readonly status: 400 | 401 | 403 | 404 | 409;
}

export class EntityNotFoundError extends DomainError {
  readonly code = "not_found";
  readonly status = 404;
}

export class BusinessLogicError extends DomainError {
  readonly code = "rule_broken";
  readonly status = 409;
}

export class NotSignedInError extends DomainError {
  readonly code = "not_signed_in";
  readonly status = 401;
  constructor(message = "Unlock Voilà to continue.") {
    super(message);
  }
}
