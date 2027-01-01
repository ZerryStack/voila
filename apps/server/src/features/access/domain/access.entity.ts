import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Ceremony, LockAfter } from "@voila/types";
import { addDays, addHours, addMinutes, isBefore } from "date-fns";
import { AnswerSchema, ClientDataSchema, type Session } from "#features/access/domain/access.schemas";
import { BusinessLogicError } from "#shared/domain";

const hash = (value: string): Buffer => createHash("sha256").update(value).digest();

export const AccessEntity = {
  /** Compares hashes, so the time it takes says nothing about how much of the code was right. */
  checkSetupCode: (given: string, expected: string): void => {
    if (!timingSafeEqual(hash(given.trim()), hash(expected)))
      throw new BusinessLogicError("That setup code isn't right.");
  },

  challengeExpiresAt: (now: Date): Date => addMinutes(now, 5),

  newToken: (): string => randomBytes(32).toString("base64url"),

  hashToken: (token: string): string => hash(token).toString("hex"),

  /** Counted from the unlock, so using the app never keeps it open. */
  endsAt: (unlockedAt: Date, lockAfter: LockAfter): Date => {
    switch (lockAfter) {
      case "15_minutes":
        return addMinutes(unlockedAt, 15);
      case "1_hour":
        return addHours(unlockedAt, 1);
      case "1_day":
        return addDays(unlockedAt, 1);
    }
  },

  isLive: (session: Pick<Session, "endsAt">, now: Date): boolean => isBefore(now, session.endsAt),

  /** The credential and challenge a browser's answer names. They are claims until the verifier agrees. */
  readAnswer: (answer: Ceremony): { credentialId: string; challenge: string } => {
    try {
      const { id, response } = AnswerSchema.parse(answer);
      const clientData = JSON.parse(Buffer.from(response.clientDataJSON, "base64url").toString("utf8"));
      return { credentialId: id, challenge: ClientDataSchema.parse(clientData).challenge };
    } catch {
      throw new BusinessLogicError("That passkey couldn't be read. Try again.");
    }
  },

  checkCanRemove: (passkeyCount: number): void => {
    if (passkeyCount <= 1)
      throw new BusinessLogicError("This is your only passkey. Add another one before removing it.");
  },
} as const;
