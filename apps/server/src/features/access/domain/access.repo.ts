import type { LockAfter, PasskeyId } from "@voila/types";
import type {
  Challenge,
  ChallengePurpose,
  Credential,
  Owner,
  Session,
  StoredPasskey,
} from "#features/access/domain/access.schemas";

/** Who may come in, and who is in now. One port, because its parts only make sense together. */
export interface AccessRepository {
  /** Inside write(), this locks the owner, so changes to passkeys happen one at a time. */
  findOwner(): Promise<Owner | null>;
  /** False when there already is one. */
  createOwner(lockAfter: LockAfter, now: Date): Promise<boolean>;
  setLockAfter(lockAfter: LockAfter): Promise<void>;

  listPasskeys(): Promise<StoredPasskey[]>;
  findPasskey(credentialId: string): Promise<StoredPasskey | null>;
  addPasskey(credential: Credential, label: string, now: Date): Promise<StoredPasskey>;
  markUsed(id: PasskeyId, counter: number, now: Date): Promise<void>;
  /** Also ends every session the passkey opened. */
  removePasskey(id: PasskeyId): Promise<boolean>;

  saveChallenge(challenge: string, purpose: ChallengePurpose, expiresAt: Date): Promise<void>;
  /** Deletes the challenge and returns it, so it can only ever be had once. Whether it is still good is a rule. */
  takeChallenge(challenge: string, purpose: ChallengePurpose): Promise<Challenge | null>;

  createSession(session: Session): Promise<void>;
  findSession(tokenHash: string): Promise<Session | null>;
  setSessionEnd(tokenHash: string, endsAt: Date): Promise<void>;
  endSession(tokenHash: string): Promise<void>;

  /** Deletes challenges and sessions that are over. */
  sweep(now: Date): Promise<{ challenges: number; sessions: number }>;
}
