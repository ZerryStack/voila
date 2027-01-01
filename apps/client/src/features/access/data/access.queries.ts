import { useQuery } from "@tanstack/react-query";
import type { AccessSettings, AccessStatus, Passkey } from "@voila/types";
import { queryClient, request } from "#shared/api";

const KEYS = { status: ["access"], passkeys: ["passkeys"], settings: ["settings"] } as const;

export const useAccessStatus = () =>
  useQuery({
    queryKey: KEYS.status,
    queryFn: () => request<AccessStatus>("GET", "/access"),
    staleTime: Number.POSITIVE_INFINITY,
    meta: { keep: true },
  });

export const usePasskeys = () =>
  useQuery({ queryKey: KEYS.passkeys, queryFn: () => request<Passkey[]>("GET", "/passkeys") });

export const useAccessSettings = () =>
  useQuery({ queryKey: KEYS.settings, queryFn: () => request<AccessSettings>("GET", "/settings") });

/** What commands write back, so nobody else needs to know the keys. */
export const AccessCache = {
  setStatus: (status: AccessStatus): void => void queryClient.setQueryData(KEYS.status, status),
  setSettings: (settings: AccessSettings): void => void queryClient.setQueryData(KEYS.settings, settings),
  refreshPasskeys: (): Promise<void> => queryClient.invalidateQueries({ queryKey: KEYS.passkeys }),
} as const;
