import { type LockAfter, PasskeyId } from "@voila/types";
import type { AccessRepository } from "#features/access/domain/access.repo.port";
import type {
  Challenge,
  ChallengePurpose,
  Credential,
  Owner,
  Session,
  StoredPasskey,
} from "#features/access/domain/access.schemas";

export class FakeAccessRepository implements AccessRepository {
  private owner: Owner | null = null;
  private passkeys: StoredPasskey[] = [];
  private readonly challenges = new Map<string, { purpose: ChallengePurpose; expiresAt: Date }>();
  private readonly sessions = new Map<string, Session>();
  private lastId = 0;

  async findOwner(): Promise<Owner | null> {
    return this.owner;
  }
  async createOwner(lockAfter: LockAfter): Promise<boolean> {
    if (this.owner) return false;
    this.owner = { lockAfter };
    return true;
  }
  async setLockAfter(lockAfter: LockAfter): Promise<void> {
    this.owner = { lockAfter };
  }
  async listPasskeys(): Promise<StoredPasskey[]> {
    return this.passkeys;
  }
  async findPasskey(credentialId: string): Promise<StoredPasskey | null> {
    return this.passkeys.find((passkey) => passkey.credentialId === credentialId) ?? null;
  }
  async addPasskey(credential: Credential, label: string, now: Date): Promise<StoredPasskey> {
    const passkey = { ...credential, id: PasskeyId(++this.lastId), label, createdAt: now, lastUsedAt: null };
    this.passkeys = [...this.passkeys, passkey];
    return passkey;
  }
  async markUsed(id: PasskeyId, counter: number, now: Date): Promise<void> {
    this.passkeys = this.passkeys.map((passkey) =>
      passkey.id === id ? { ...passkey, counter, lastUsedAt: now } : passkey,
    );
  }
  async removePasskey(id: PasskeyId): Promise<boolean> {
    const before = this.passkeys.length;
    this.passkeys = this.passkeys.filter((passkey) => passkey.id !== id);
    for (const [key, session] of this.sessions) if (session.passkeyId === id) this.sessions.delete(key);
    return this.passkeys.length < before;
  }
  async saveChallenge(challenge: string, purpose: ChallengePurpose, expiresAt: Date): Promise<void> {
    this.challenges.set(challenge, { purpose, expiresAt });
  }
  async takeChallenge(challenge: string, purpose: ChallengePurpose): Promise<Challenge | null> {
    const found = this.challenges.get(challenge);
    if (found?.purpose !== purpose) return null;
    this.challenges.delete(challenge);
    return { expiresAt: found.expiresAt };
  }
  async createSession(session: Session): Promise<void> {
    this.sessions.set(session.tokenHash, session);
  }
  async findSession(tokenHash: string): Promise<Session | null> {
    return this.sessions.get(tokenHash) ?? null;
  }
  async setSessionEnd(tokenHash: string, endsAt: Date): Promise<void> {
    const session = this.sessions.get(tokenHash);
    if (session) this.sessions.set(tokenHash, { ...session, endsAt });
  }
  async endSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }
  async sweep(now: Date): Promise<{ challenges: number; sessions: number }> {
    const removed = { challenges: 0, sessions: 0 };
    for (const [key, { expiresAt }] of this.challenges) {
      const expired = expiresAt <= now;
      if (!expired) continue;
      this.challenges.delete(key);
      removed.challenges += 1;
    }
    for (const [key, { endsAt }] of this.sessions) {
      const ended = endsAt <= now;
      if (!ended) continue;
      this.sessions.delete(key);
      removed.sessions += 1;
    }
    return removed;
  }
}
