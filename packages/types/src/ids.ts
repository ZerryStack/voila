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

/** One dated note on how a goal is going. */
export type EntryId = Brand<number, "EntryId">;
export const EntryId = (value: number): EntryId => value as EntryId;
export const EntryIdSchema = positiveInt.transform(EntryId);

/** A photo's name in storage: when it was added, then something nobody could guess. */
export type PhotoId = Brand<string, "PhotoId">;
export const PhotoId = (value: string): PhotoId => value as PhotoId;
export const PhotoIdSchema = z
  .string()
  .regex(/^\d{13}-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
  .transform(PhotoId);

/** A passkey's row. Not the WebAuthn credential ID, which the client never needs to name. */
export type PasskeyId = Brand<number, "PasskeyId">;

export const PasskeyId = (value: number): PasskeyId => value as PasskeyId;

export const PasskeyIdSchema = positiveInt.transform(PasskeyId);
