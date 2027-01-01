import {
  browserSupportsWebAuthn,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import type { AccessStatus, Ceremony, LockAfter, Passkey, PasskeyId } from "@voila/types";
import { AccessCache } from "#features/access/data";
import { AccessEntity } from "#features/access/domain";
import { strings } from "#features/access/language";
import { ApiFailure, Memory, request } from "#shared/api";
import { attempt } from "#shared/toast";

const withDevice = <T>(work: () => Promise<T>): Promise<T | null> =>
  attempt(async () => {
    try {
      return await work();
    } catch (error) {
      if (AccessEntity.wasCancelled(error)) throw new ApiFailure("failed", strings.t("cancelled"));
      throw error;
    }
  }, strings.t("failed"));

const create = async (options: Ceremony) =>
  startRegistration({ optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON });

const deviceName = (): string => {
  const agent = navigator.userAgent;
  if (/iPhone/.test(agent)) return strings.t("device.iPhone");
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/iPad/.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1)) return strings.t("device.iPad");
  return /Mac/.test(agent) ? strings.t("device.Mac") : strings.t("device.other");
};

/** The lock goes up first, so no screen is left asking for what is about to be forgotten. */
const forget = (): void => {
  AccessCache.setStatus({ state: "locked", locksAt: null });
  Memory.forget();
};

export const AccessCommands = {
  /** Whether this browser can use a passkey at all. Ones built into other apps often can't. */
  canUsePasskeys: (): boolean => browserSupportsWebAuthn(),

  setUp: (code: string) =>
    withDevice(async () => {
      const response = await create(await request<Ceremony>("POST", "/access/setup/start", { code }));
      const status = await request<AccessStatus>("POST", "/access/setup/finish", { label: deviceName(), response });
      AccessCache.setStatus(status);
      return status;
    }),

  unlock: () =>
    withDevice(async () => {
      const options = await request<Ceremony>("POST", "/access/unlock/start");
      const response = await startAuthentication({
        optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON,
      });
      const status = await request<AccessStatus>("POST", "/access/unlock/finish", response);
      AccessCache.setStatus(status);
      return status;
    }),

  /** Hides everything first. Telling the server can wait a moment, or fail, and the screen is still locked. */
  lock: () => {
    forget();
    return attempt(() => request("POST", "/access/lock"));
  },

  /** The server has already ended the session. */
  sessionEnded: forget,

  addPasskey: () =>
    withDevice(async () => {
      const response = await create(await request<Ceremony>("POST", "/passkeys/start"));
      const passkey = await request<Passkey>("POST", "/passkeys", { label: strings.t("device.extra"), response });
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
      AccessCache.setStatus(status);
      return status;
    }),
} as const;
