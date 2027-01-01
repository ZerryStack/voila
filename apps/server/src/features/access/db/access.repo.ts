import type { LockAfter, PasskeyId } from "@voila/types";
import { and, asc, eq, lte } from "drizzle-orm";
import type {
  AccessRepository,
  ChallengePurpose,
  Credential,
  Owner,
  Session,
  StoredPasskey,
} from "#features/access/domain";
import { challenges, currentDb, owner, passkeys, sessions } from "#shared/database";

export class DrizzleAccessRepository implements AccessRepository {
  async findOwner(): Promise<Owner | null> {
    const [row] = await currentDb().select({ lockAfter: owner.lockAfter }).from(owner).for("update");
    return row ?? null;
  }

  async createOwner(lockAfter: LockAfter, now: Date): Promise<boolean> {
    const added = await currentDb()
      .insert(owner)
      .values({ id: 1, lockAfter, createdAt: now })
      .onConflictDoNothing()
      .returning({ id: owner.id });
    return added.length > 0;
  }

  async setLockAfter(lockAfter: LockAfter): Promise<void> {
    await currentDb().update(owner).set({ lockAfter }).where(eq(owner.id, 1));
  }

  async listPasskeys(): Promise<StoredPasskey[]> {
    return await currentDb().select().from(passkeys).orderBy(asc(passkeys.id));
  }

  async findPasskey(credentialId: string): Promise<StoredPasskey | null> {
    const [row] = await currentDb().select().from(passkeys).where(eq(passkeys.credentialId, credentialId));
    return row ?? null;
  }

  async addPasskey(credential: Credential, label: string, now: Date): Promise<StoredPasskey> {
    const [row] = await currentDb()
      .insert(passkeys)
      .values({ ...credential, label, createdAt: now })
      .returning();
    if (!row) throw new Error("The passkey was not inserted.");
    return row;
  }

  async markUsed(id: PasskeyId, counter: number, now: Date): Promise<void> {
    await currentDb().update(passkeys).set({ counter, lastUsedAt: now }).where(eq(passkeys.id, id));
  }

  async removePasskey(id: PasskeyId): Promise<boolean> {
    const removed = await currentDb().delete(passkeys).where(eq(passkeys.id, id)).returning({ id: passkeys.id });
    return removed.length > 0;
  }

  async saveChallenge(challenge: string, purpose: ChallengePurpose, expiresAt: Date): Promise<void> {
    await currentDb().insert(challenges).values({ challenge, purpose, expiresAt });
  }

  async useChallenge(challenge: string, purpose: ChallengePurpose, now: Date): Promise<boolean> {
    const [used] = await currentDb()
      .delete(challenges)
      .where(and(eq(challenges.challenge, challenge), eq(challenges.purpose, purpose)))
      .returning({ expiresAt: challenges.expiresAt });
    return used !== undefined && used.expiresAt > now;
  }

  async createSession(session: Session): Promise<void> {
    await currentDb().insert(sessions).values(session);
  }

  async findSession(tokenHash: string): Promise<Session | null> {
    const [row] = await currentDb().select().from(sessions).where(eq(sessions.tokenHash, tokenHash));
    return row ?? null;
  }

  async setSessionEnd(tokenHash: string, endsAt: Date): Promise<void> {
    await currentDb().update(sessions).set({ endsAt }).where(eq(sessions.tokenHash, tokenHash));
  }

  async endSession(tokenHash: string): Promise<void> {
    await currentDb().delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  async sweep(now: Date): Promise<{ challenges: number; sessions: number }> {
    const db = currentDb();
    const over = await db
      .delete(challenges)
      .where(lte(challenges.expiresAt, now))
      .returning({ id: challenges.challenge });
    const ended = await db.delete(sessions).where(lte(sessions.endsAt, now)).returning({ id: sessions.passkeyId });
    return { challenges: over.length, sessions: ended.length };
  }
}
