import {
  browserSupportsWebAuthn,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { AccessRules } from "@voila/domain";
import type { AccessStatus, Ceremony, LockAfter, Passkey, PasskeyId } from "@voila/types";
import { differenceInMilliseconds, parseISO } from "date-fns";
import { AccessCache, PasskeySecret, PendingLock } from "#features/access/data";
import { AccessEntity } from "#features/access/domain";
import { strings } from "#features/access/language";
import { ApiFailure, Connection, Memory, request } from "#shared/api";
import { Clock } from "#shared/lib";
import { attempt } from "#shared/toast";
import { Vault, WrongKey } from "#shared/vault";

const withDevice = <T>(work: () => Promise<T>): Promise<T | null> =>
  attempt(async () => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof WrongKey) throw new ApiFailure("failed", strings.t("wrongKey"));
      if (AccessEntity.wasCancelled(error)) throw new ApiFailure("failed", strings.t("cancelled"));
      throw error;
    }
  }, strings.t("failed"));

const create = async (options: Ceremony) =>
  PasskeySecret.take(
    await startRegistration({
      optionsJSON: PasskeySecret.ask(options) as unknown as PublicKeyCredentialCreationOptionsJSON,
    }),
  );

const use = async (options: Ceremony) =>
  PasskeySecret.take(
    await startAuthentication({
      optionsJSON: PasskeySecret.ask(options) as unknown as PublicKeyCredentialRequestOptionsJSON,
    }),
  );

/** The server let us in. Opens what is kept on this device with the same Face ID. */
const enter = async (status: AccessStatus, credentialId: string, secret: ArrayBuffer | null): Promise<AccessStatus> => {
  if (secret && status.locksAt) {
    const lockMs = differenceInMilliseconds(parseISO(status.locksAt), Clock.now());
    // Being unable to keep anything here is no reason to stay out.
    await Vault.open(credentialId, secret, lockMs).catch(() => Vault.close());
  }
  PendingLock.clear();
  AccessCache.setVisit({ ...status, session: "live" });
  return status;
};

/** Without the server, nobody checks the passkey's signature. What counts is that only the passkey can make the key. */
const enterOffline = async (known: string[]): Promise<AccessStatus> => {
  const challenge = btoa(crypto.randomUUID()).replaceAll("=", "");
  const { answer, secret } = await use({
    challenge,
    rpId: location.hostname,
    userVerification: "required",
    allowCredentials: known.map((id) => ({ id, type: "public-key" })),
  });
  const lockMs = await Vault.lockMs(answer.id);
  if (!secret || lockMs === null) throw new WrongKey();
  const { locksAt } = await Vault.open(answer.id, secret, lockMs);
  const status: AccessStatus = { state: "signed_in", locksAt: locksAt.toISOString() };
  AccessCache.setVisit({ ...status, session: "unreachable" });
  return status;
};

const isDown = (error: unknown): boolean =>
  error instanceof ApiFailure && (error.code === "offline" || error.code === "failed");

const deviceName = (): string => {
  const agent = navigator.userAgent;
  if (/iPhone/.test(agent)) return strings.t("device.iPhone");
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/iPad/.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1)) return strings.t("device.iPad");
  return /Mac/.test(agent) ? strings.t("device.Mac") : strings.t("device.other");
};

/** The lock goes up first, so no screen is left asking for what is about to be forgotten. */
const forget = (): Promise<void> => {
  const session = Connection.isReachable() ? "none" : "unreachable";
  AccessCache.setVisit({ state: "locked", locksAt: null, session });
  Memory.forget();
  return Vault.close();
};

export const AccessCommands = {
  /** Whether this browser can use a passkey at all. Ones built into other apps often can't. */
  canUsePasskeys: (): boolean => browserSupportsWebAuthn(),

  setUp: (code: string) =>
    withDevice(async () => {
      const { answer, secret } = await create(await request<Ceremony>("POST", "/access/setup/start", { code }));
      const body = { label: deviceName(), response: answer };
      return enter(await request<AccessStatus>("POST", "/access/setup/finish", body), answer.id, secret);
    }),

  /** Asks the server first. When it can't be reached, opens what is kept on this device instead. */
  unlock: () =>
    withDevice(async () => {
      let options: Ceremony;
      try {
        options = await request<Ceremony>("POST", "/access/unlock/start");
      } catch (error) {
        const known = isDown(error) ? await Vault.known() : [];
        if (known.length === 0) throw error;
        return enterOffline(known);
      }
      const { answer, secret } = await use(options);
      return enter(await request<AccessStatus>("POST", "/access/unlock/finish", answer), answer.id, secret);
    }),

  /** Hides everything first. If the server can't be told now, it is told before anything else next time. */
  lock: async () => {
    PendingLock.set();
    await forget();
    await PendingLock.send().catch(() => {});
  },

  /** The server has ended the session. What was opened without it stays open, and can't sync until it is unlocked. */
  sessionEnded: (): void => {
    const visit = AccessCache.visit();
    if (visit?.state === "signed_in" && visit.session !== "live") AccessCache.setVisit({ ...visit, session: "none" });
    else void forget();
  },

  addPasskey: () =>
    withDevice(async () => {
      const { answer } = await create(await request<Ceremony>("POST", "/passkeys/start"));
      const body = { label: strings.t("device.extra"), response: answer };
      const passkey = await request<Passkey>("POST", "/passkeys", body);
      await AccessCache.refreshPasskeys();
      return passkey;
    }),

  removePasskey: (id: PasskeyId) =>
    attempt(async () => {
      await request("DELETE", `/passkeys/${id}`);
      await AccessCache.refreshPasskeys();
      return id;
    }),

  setLockAfter: (lockAfter: LockAfter) =>
    attempt(async () => {
      const status = await request<AccessStatus>("PUT", "/settings", { lockAfter });
      AccessCache.setSettings({ lockAfter });
      AccessCache.setVisit({ ...status, session: "live" });
      if (status.locksAt) await Vault.setLock(AccessRules.lockMs(lockAfter), parseISO(status.locksAt));
      return status;
    }),
} as const;
