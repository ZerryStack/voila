import { z } from "zod";

export declare const brand: unique symbol;

export type Brand<T, B extends string> = T & { readonly [brand]: B };

const positiveInt = z.number().int().positive();

/**
 * Goals, steps, entries and commands are named by whoever makes them, so a device can go on working with something the
 * server hasn't heard of yet.
 */
export type GoalId = Brand<string, "GoalId">;

export const GoalId = (value: string): GoalId => value as GoalId;

export const GoalIdSchema = z.uuid().transform(GoalId);

/** One step on a goal's checklist. */
export type StepId = Brand<string, "StepId">;

export const StepId = (value: string): StepId => value as StepId;

export const StepIdSchema = z.uuid().transform(StepId);

/** One dated note on how a goal is going. */
export type EntryId = Brand<string, "EntryId">;
export const EntryId = (value: string): EntryId => value as EntryId;
export const EntryIdSchema = z.uuid().transform(EntryId);

/** An uploaded file's name in storage: when it was added, then something nobody could guess. */
export type FileId = Brand<string, "FileId">;
export const FileId = (value: string): FileId => value as FileId;
export const FileIdSchema = z
  .string()
  .regex(/^\d{13}-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
  .transform(FileId);

export type CommandId = Brand<string, "CommandId">;
export const CommandId = (value: string): CommandId => value as CommandId;
export const CommandIdSchema = z.uuid().transform(CommandId);

/** A passkey's row. Not the WebAuthn credential ID, which the client never needs to name. */
export type PasskeyId = Brand<number, "PasskeyId">;

export const PasskeyId = (value: number): PasskeyId => value as PasskeyId;

export const PasskeyIdSchema = positiveInt.transform(PasskeyId);
