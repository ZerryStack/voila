import { useQuery } from "@tanstack/react-query";
import type { AccessSettings, AccessStatus, Passkey } from "@voila/types";
import { DeviceVisit } from "#features/access/data/device-visit";
import type { Visit } from "#features/access/domain";
import { Connection, queryClient, request } from "#shared/api";

const KEYS = { visit: ["access"], passkeys: ["passkeys"], settings: ["settings"] } as const;
const LOCK_LATER = "voila:lock";

/** Everyone waiting to call the server hears at once whether it would let us in. */
const settle = (visit: Visit): Visit => {
  Connection.setSession(visit.state === "signed_in" && visit.session === "live");
  return visit;
};

/** A lock the server hasn't heard about yet. Until it has, its session could still let someone in. */
export const PendingLock = {
  set: (): void => localStorage.setItem(LOCK_LATER, "1"),
  clear: (): void => localStorage.removeItem(LOCK_LATER),
  send: async (): Promise<void> => {
    const isPending = localStorage.getItem(LOCK_LATER) !== null;
    if (!isPending) return;
    await request("POST", "/access/lock");
    PendingLock.clear();
  },
} as const;

const fromServer = async (current: Visit | undefined): Promise<Visit> => {
  await PendingLock.send();
  const status = await request<AccessStatus>("GET", "/access");
  if (status.state === "signed_in") {
    if (status.locksAt) DeviceVisit.open(status.locksAt);
    return { ...status, session: "live" };
  }
  // Opened here while there was no connection. It stays open, and the person can unlock again to sync.
  const staysOpen =
    status.state === "locked" &&
    current?.state === "signed_in" &&
    current.session !== "live" &&
    DeviceVisit.locksAt() !== null;
  if (staysOpen) return { ...current, session: "none" };
  DeviceVisit.close();
  return { ...status, session: "none" };
};

const fromDevice = (error: unknown): Visit => {
  const locksAt = DeviceVisit.locksAt();
  if (locksAt) return { state: "signed_in", locksAt, session: "unreachable" };
  const wasUnlockedBefore = DeviceVisit.lockMs() !== null;
  if (wasUnlockedBefore) return { state: "locked", locksAt: null, session: "unreachable" };
  throw error; // Nothing is kept here, so there is nothing to open.
};

export const useVisit = () =>
  useQuery({
    queryKey: KEYS.visit,
    queryFn: async () => {
      const current = queryClient.getQueryData<Visit>(KEYS.visit);
      return settle(await fromServer(current).catch(fromDevice));
    },
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    meta: { keep: true },
  });

export const usePasskeys = () =>
  useQuery({ queryKey: KEYS.passkeys, queryFn: () => request<Passkey[]>("GET", "/passkeys") });

export const useAccessSettings = () =>
  useQuery({ queryKey: KEYS.settings, queryFn: () => request<AccessSettings>("GET", "/settings") });

/** What commands write back, so nobody else needs to know the keys. */
export const AccessCache = {
  visit: (): Visit | undefined => queryClient.getQueryData<Visit>(KEYS.visit),
  setVisit: (visit: Visit): void => void queryClient.setQueryData(KEYS.visit, settle(visit)),
  setSettings: (settings: AccessSettings): void => void queryClient.setQueryData(KEYS.settings, settings),
  refreshPasskeys: (): Promise<void> => queryClient.invalidateQueries({ queryKey: KEYS.passkeys }),
} as const;
