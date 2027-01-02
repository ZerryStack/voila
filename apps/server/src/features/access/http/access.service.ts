import { AccessRules } from "@voila/domain";
import type { AccessSettings, AccessStatus, Ceremony, LockAfter, NewPasskey, Passkey, PasskeyId } from "@voila/types";
import { inject } from "#di";
import {
  AccessEntity,
  accessRepoToken,
  type ChallengePurpose,
  passkeyVerifierToken,
  type Session,
  type StoredPasskey,
} from "#features/access/domain";
import { configToken } from "#shared/config";
import { write } from "#shared/database";
import { BusinessLogicError, clockToken, EntityNotFoundError, NotSignedInError } from "#shared/domain";

const passkeyVerifier = () => inject(passkeyVerifierToken);
const config = () => inject(configToken);
const accessRepo = () => inject(accessRepoToken);
const clock = () => inject(clockToken);

/** A new session: the token goes to the browser, and only its hash is kept. */
export interface Unlocked {
  token: string;
  endsAt: Date;
}

const DEFAULT_LOCK_AFTER: LockAfter = "1_hour";
const ALREADY_SET_UP = "Voilà is already set up. Unlock it with your passkey.";
const REFUSED = "That didn't work. Try again.";

const toPasskey = ({ id, label, createdAt, lastUsedAt }: StoredPasskey): Passkey => ({
  id,
  label,
  createdAt: createdAt.toISOString(),
  lastUsedAt: lastUsedAt?.toISOString() ?? null,
});

const newChallenge = async (purpose: ChallengePurpose): Promise<string> => {
  const challenge = AccessEntity.newToken();
  await write(() => accessRepo().saveChallenge(challenge, purpose, AccessEntity.challengeExpiresAt(clock().now())));
  return challenge;
};

/** Spends the challenge before anything is checked, in its own write, so a refused answer can't be tried again. */
const spendChallenge = async (answer: Ceremony, purpose: ChallengePurpose) => {
  const claim = AccessEntity.readAnswer(answer);
  const challenge = await write(() => accessRepo().takeChallenge(claim.challenge, purpose));
  const isGood = challenge !== null && AccessEntity.isFresh(challenge, clock().now());
  if (!isGood) throw new BusinessLogicError("That took too long. Try again.");
  return claim;
};

const openSession = async (passkeyId: PasskeyId, lockAfter: LockAfter): Promise<Unlocked> => {
  const token = AccessEntity.newToken();
  const unlockedAt = clock().now();
  const endsAt = AccessRules.endsAt(unlockedAt, lockAfter);
  await accessRepo().createSession({ tokenHash: AccessEntity.hashToken(token), passkeyId, unlockedAt, endsAt });
  return { token, endsAt };
};

const liveSession = async (token: string | undefined): Promise<Session | null> => {
  if (!token) return null;
  const session = await accessRepo().findSession(AccessEntity.hashToken(token));
  const isLive = session !== null && AccessEntity.isLive(session, clock().now());
  return isLive ? session : null;
};

const requireSession = async (token: string | undefined): Promise<Session> => {
  const session = await liveSession(token);
  if (!session) throw new NotSignedInError();
  return session;
};

const verifyNewPasskey = async (answer: Ceremony, purpose: ChallengePurpose) => {
  const { challenge } = await spendChallenge(answer, purpose);
  const credential = await passkeyVerifier().finishCreate(answer, challenge);
  if (!credential) throw new BusinessLogicError(REFUSED);
  return credential;
};

export const AccessService = {
  requireSession,

  status: async (token: string | undefined): Promise<AccessStatus> => {
    const session = await liveSession(token);
    if (session) return { state: "signed_in", locksAt: session.endsAt.toISOString() };
    const owner = await accessRepo().findOwner();
    return { state: owner ? "locked" : "needs_setup", locksAt: null };
  },

  startSetup: async (code: string): Promise<Ceremony> => {
    const owner = await accessRepo().findOwner();
    if (owner) throw new BusinessLogicError(ALREADY_SET_UP);
    AccessEntity.checkSetupCode(code, config().setupCode);
    return passkeyVerifier().startCreate(await newChallenge("setup"), []);
  },

  /** The setup challenge is only given out for the right code, so answering it proves the code was known. */
  finishSetup: async ({ label, response }: NewPasskey): Promise<Unlocked> => {
    const credential = await verifyNewPasskey(response, "setup");
    return write(async () => {
      const isFirst = await accessRepo().createOwner(DEFAULT_LOCK_AFTER, clock().now());
      if (!isFirst) throw new BusinessLogicError(ALREADY_SET_UP);
      const passkey = await accessRepo().addPasskey(credential, label, clock().now());
      return openSession(passkey.id, DEFAULT_LOCK_AFTER);
    });
  },

  startUnlock: async (): Promise<Ceremony> => passkeyVerifier().startUse(await newChallenge("unlock")),

  finishUnlock: async (answer: Ceremony): Promise<Unlocked> => {
    const { credentialId, challenge } = await spendChallenge(answer, "unlock");
    const passkey = await accessRepo().findPasskey(credentialId);
    const counter = passkey && (await passkeyVerifier().finishUse(answer, challenge, passkey));
    const verified = passkey !== null && counter !== null;
    if (!verified) throw new BusinessLogicError(REFUSED);
    return write(async () => {
      const owner = await accessRepo().findOwner();
      if (!owner) throw new BusinessLogicError(REFUSED);
      await accessRepo().markUsed(passkey.id, counter, clock().now());
      return openSession(passkey.id, owner.lockAfter);
    });
  },

  lock: async (token: string | undefined): Promise<void> => {
    if (token) await write(() => accessRepo().endSession(AccessEntity.hashToken(token)));
  },

  settings: async (): Promise<AccessSettings> => ({
    lockAfter: (await accessRepo().findOwner())?.lockAfter ?? DEFAULT_LOCK_AFTER,
  }),

  /** Applies to this visit as well, still counted from when it was unlocked. */
  setLockAfter: async (token: string | undefined, lockAfter: LockAfter): Promise<{ endsAt: Date }> => {
    const session = await requireSession(token);
    const endsAt = AccessRules.endsAt(session.unlockedAt, lockAfter);
    await write(async () => {
      await accessRepo().setLockAfter(lockAfter);
      await accessRepo().setSessionEnd(session.tokenHash, endsAt);
    });
    return { endsAt };
  },

  listPasskeys: async (): Promise<Passkey[]> => (await accessRepo().listPasskeys()).map(toPasskey),

  startAddPasskey: async (): Promise<Ceremony> =>
    passkeyVerifier().startCreate(await newChallenge("add_passkey"), await accessRepo().listPasskeys()),

  finishAddPasskey: async ({ label, response }: NewPasskey): Promise<Passkey> => {
    const credential = await verifyNewPasskey(response, "add_passkey");
    return toPasskey(await write(() => accessRepo().addPasskey(credential, label, clock().now())));
  },

  removePasskey: (id: PasskeyId): Promise<void> =>
    write(async () => {
      await accessRepo().findOwner(); // Locks the owner, so two removals can't both see "one other left".
      const passkeys = await accessRepo().listPasskeys();
      const exists = passkeys.some((passkey) => passkey.id === id);
      if (!exists) throw new EntityNotFoundError("That passkey is already gone.");
      AccessEntity.checkCanRemove(passkeys.length);
      await accessRepo().removePasskey(id);
    }),
} as const;
