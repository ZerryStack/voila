import type { Ceremony } from "@voila/types";
import type { Credential } from "#features/access/domain/access.schemas";

/** The cryptography behind a passkey. It always insists on Face ID, Touch ID or the device's passcode. */
export interface PasskeyVerifier {
  startCreate(challenge: string, existing: Credential[]): Promise<Ceremony>;
  /** Null when the answer doesn't hold up. */
  finishCreate(answer: Ceremony, challenge: string): Promise<Credential | null>;
  startUse(challenge: string): Promise<Ceremony>;
  /** The passkey's new counter, or null when the answer doesn't hold up. */
  finishUse(answer: Ceremony, challenge: string, credential: Credential): Promise<number | null>;
}
