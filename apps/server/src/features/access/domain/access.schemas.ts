import type { LockAfter, PasskeyId } from "@voila/types";
import { z } from "zod";

/** What a challenge was issued for. A response to one can't be used for another. */
export type ChallengePurpose = "setup" | "unlock" | "add_passkey";

export interface Owner {
  lockAfter: LockAfter;
}

/** What a passkey proves itself with. The private half never leaves the phone. */
export interface Credential {
  credentialId: string;
  publicKey: string;
  counter: number;
  transports: string[];
}

export interface StoredPasskey extends Credential {
  id: PasskeyId;
  label: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

/** Good for one answer, and not for long. */
export interface Challenge {
  expiresAt: Date;
}

export interface Session {
  tokenHash: string;
  passkeyId: PasskeyId;
  unlockedAt: Date;
  endsAt: Date;
}

/** The only parts of a browser's answer we read ourselves. The verifier checks all of it. */
export const AnswerSchema = z.object({
  id: z.string().min(1).max(2048),
  response: z.object({ clientDataJSON: z.string().min(1).max(8192) }),
});

export const ClientDataSchema = z.object({ challenge: z.string().min(1).max(512) });
