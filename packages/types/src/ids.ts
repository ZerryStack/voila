import { z } from "zod";

export declare const brand: unique symbol;

export type Brand<T, B extends string> = T & { readonly [brand]: B };

const positiveInt = z.number().int().positive();

export type GoalId = Brand<number, "GoalId">;

export const GoalId = (value: number): GoalId => value as GoalId;

export const GoalIdSchema = positiveInt.transform(GoalId);

/** One step on a goal's checklist. */
export type StepId = Brand<number, "StepId">;

export const StepId = (value: number): StepId => value as StepId;

export const StepIdSchema = positiveInt.transform(StepId);

/** A passkey's row. Not the WebAuthn credential ID, which the client never needs to name. */
export type PasskeyId = Brand<number, "PasskeyId">;

export const PasskeyId = (value: number): PasskeyId => value as PasskeyId;

export const PasskeyIdSchema = positiveInt.transform(PasskeyId);
