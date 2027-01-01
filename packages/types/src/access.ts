import { z } from "zod";
import { InstantSchema } from "#dates";
import { AccessStateSchema, ErrorCodeSchema, LockAfterSchema } from "#enums";
import { PasskeyIdSchema } from "#ids";

export const AccessStatusSchema = z.object({ state: AccessStateSchema, locksAt: InstantSchema.nullable() });
export type AccessStatus = z.infer<typeof AccessStatusSchema>;

export const SetupCodeSchema = z.object({ code: z.string().min(1, "Enter your setup code.").max(200) });
export type SetupCode = z.infer<typeof SetupCodeSchema>;

/**
 * What the browser and the server hand each other to make or use a passkey. Its shape belongs to WebAuthn: the library
 * on each side reads it, and nothing in between looks inside.
 */
export const CeremonySchema = z.record(z.string(), z.unknown());
export type Ceremony = z.infer<typeof CeremonySchema>;

export const NewPasskeySchema = z.object({
  label: z.string().trim().min(1, "Name this passkey.").max(60, "Keep the name under 60 characters."),
  response: CeremonySchema,
});
export type NewPasskey = z.infer<typeof NewPasskeySchema>;

export const PasskeySchema = z.object({
  id: PasskeyIdSchema,
  label: z.string(),
  createdAt: InstantSchema,
  lastUsedAt: InstantSchema.nullable(),
});
export type Passkey = z.infer<typeof PasskeySchema>;

export const AccessSettingsSchema = z.object({ lockAfter: LockAfterSchema });
export type AccessSettings = z.infer<typeof AccessSettingsSchema>;

export const ApiErrorSchema = z.object({ code: ErrorCodeSchema, message: z.string() });
export type ApiError = z.infer<typeof ApiErrorSchema>;
