import { RuleError } from "@voila/domain";
import { useSyncExternalStore } from "react";
import { ApiFailure } from "#shared/api";

export interface Toast {
  id: number;
  text: string;
}

let toasts: Toast[] = [];
let lastId = 0;
const listeners = new Set<() => void>();
const set = (next: Toast[]): void => {
  toasts = next;
  for (const listener of listeners) listener();
};

export const Toasts = {
  show: (text: string): void => {
    const id = ++lastId;
    set([...toasts.filter((toast) => toast.text !== text), { id, text }]);
    setTimeout(() => Toasts.dismiss(id), 6000);
  },
  dismiss: (id: number): void => set(toasts.filter((toast) => toast.id !== id)),
  clear: (): void => set([]),
} as const;

export const useToasts = (): Toast[] =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
  );

/** Runs a command. When it fails, says why and returns null, so the caller knows to leave things as they are. */
export const attempt = async <T>(
  work: () => Promise<T>,
  fallback = "That didn't work. Try again.",
): Promise<T | null> => {
  try {
    return await work();
  } catch (error) {
    // The lock screen already says what a session ending means.
    const sessionEnded = error instanceof ApiFailure && error.code === "not_signed_in";
    if (!sessionEnded) {
      const isForThePerson = error instanceof ApiFailure || error instanceof RuleError;
      Toasts.show(isForThePerson ? error.message : fallback);
    }
    return null;
  }
};
