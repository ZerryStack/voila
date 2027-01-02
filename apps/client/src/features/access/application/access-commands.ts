import {
  browserSupportsWebAuthn,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { AccessRules } from "@voila/domain";
import type { AccessStatus, Ceremony, LockAfter, Passkey, PasskeyId } from "@voila/types";
import { addMilliseconds } from "date-fns";
import { AccessCache, DeviceVisit, PendingLock } from "#features/access/data";
import { AccessEntity } from "#features/access/domain";
import { strings } from "#features/access/language";
import { ApiFailure, Connection, Memory, request } from "#shared/api";
import { Clock } from "#shared/lib";
import { attempt } from "#shared/toast";

const withDevice = <T>(work: () => Promise<T>): Promise<T | null> =>
  attempt(async () => {
    try {
      return await work();
    } catch (error) {
      const wasCancelled = AccessEntity.wasCancelled(error);
      if (wasCancelled) throw new ApiFailure("failed", strings.t("cancelled"));
      throw error;
    }
  }, strings.t("failed"));

const create = (options: Ceremony) =>
  startRegistration({ optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON });

const use = (options: Ceremony) =>
  startAuthentication({ optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON });

/** The server let us in. */
const enter = (status: AccessStatus): AccessStatus => {
  if (status.locksAt) DeviceVisit.open(status.locksAt);
  PendingLock.clear();
  AccessCache.setVisit({ ...status, session: "live" });
  return status;
};

/**
 * Without the server, nobody checks the passkey's signature. Face ID still has to recognize the person, which keeps out
 * anyone who picks up a device that is already unlocked.
 */
const enterOffline = async (lockMs: number): Promise<AccessStatus> => {
  const challenge = btoa(crypto.randomUUID()).replaceAll("=", "");
  await use({ challenge, rpId: location.hostname, userVerification: "required" });
  const locksAt = addMilliseconds(Clock.now(), lockMs).toISOString();
  DeviceVisit.open(locksAt, lockMs);
  const status: AccessStatus = { state: "signed_in", locksAt };
  AccessCache.setVisit({ ...status, session: "unreachable" });
  return status;
};

const isDown = (error: unknown): boolean =>
  error instanceof ApiFailure && (error.code === "offline" || error.code === "failed");

const deviceName = (): string => {
  const agent = navigator.userAgent;
  const isIPhone = /iPhone/.test(agent);
  const isMac = /Mac/.test(agent);
  if (isIPhone) return strings.t("device.iPhone");
  // An iPad says it is a Mac, but no Mac has a touch screen.
  const isIPad = /iPad/.test(agent) || (isMac && navigator.maxTouchPoints > 1);
  if (isIPad) return strings.t("device.iPad");
  return isMac ? strings.t("device.Mac") : strings.t("device.other");
};

/** The lock goes up first, so no screen is left asking for what is about to be forgotten. */
const forget = (): void => {
  const isReachable = Connection.isReachable();
  const session = isReachable ? "none" : "unreachable";
  AccessCache.setVisit({ state: "locked", locksAt: null, session });
  Memory.forget();
  DeviceVisit.close();
};

export const AccessCommands = {
  /** Whether this browser can use a passkey at all. Ones built into other apps often can't. */
  canUsePasskeys: (): boolean => browserSupportsWebAuthn(),

  setUp: (code: string) =>
    withDevice(async () => {
      const answer = await create(await request<Ceremony>("POST", "/access/setup/start", { code }));
      const body = { label: deviceName(), response: answer };
      return enter(await request<AccessStatus>("POST", "/access/setup/finish", body));
    }),

  /** Asks the server first. When it can't be reached, opens what is kept on this device instead. */
  unlock: () =>
    withDevice(async () => {
      let options: Ceremony;
      try {
        options = await request<Ceremony>("POST", "/access/unlock/start");
      } catch (error) {
        const serverIsDown = isDown(error);
        if (!serverIsDown) throw error;
        const lockMs = DeviceVisit.lockMs();
        const nothingHere = lockMs === null;
        if (nothingHere) throw error;
        return enterOffline(lockMs);
      }
      const answer = await use(options);
      return enter(await request<AccessStatus>("POST", "/access/unlock/finish", answer));
    }),

  /** Hides everything first. If the server can't be told now, it is told before anything else next time. */
  lock: async () => {
    PendingLock.set();
    forget();
    await PendingLock.send().catch(() => {});
  },

  /** The server has ended the session. What was opened without it stays open, and can't sync until it is unlocked. */
  sessionEnded: (): void => {
    const visit = AccessCache.visit();
    const openedHere = visit?.state === "signed_in" && visit.session !== "live";
    if (openedHere) AccessCache.setVisit({ ...visit, session: "none" });
    else forget();
  },

  addPasskey: () =>
    withDevice(async () => {
      const answer = await create(await request<Ceremony>("POST", "/passkeys/start"));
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
      if (status.locksAt) DeviceVisit.open(status.locksAt, AccessRules.lockMs(lockAfter));
      return status;
    }),
} as const;
