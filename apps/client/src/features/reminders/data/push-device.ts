import { type PushSubscription, PushSubscriptionSchema } from "@voila/types";
import type { DeviceFacts } from "#features/reminders/domain";

/** This browser's side of notifications. Stories hand in their own, because a browser under test has none. */
export interface PushDevice {
  facts(): Promise<DeviceFacts>;
  /** Asks the person if it has to. Null when they say no. */
  subscribe(publicKey: string): Promise<PushSubscription | null>;
  unsubscribe(): Promise<void>;
}

const registered = async (): Promise<globalThis.PushSubscription | null> => {
  const worker = await navigator.serviceWorker.getRegistration();
  return (await worker?.pushManager.getSubscription()) ?? null;
};

/** An iPad says it is a Mac, but no Mac has a touch screen. */
const isAppleMobile = (): boolean =>
  /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const browserDevice: PushDevice = {
  facts: async () => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    return {
      supported,
      appleMobile: isAppleMobile(),
      permission: supported ? Notification.permission : "default",
      endpoint: supported ? ((await registered())?.endpoint ?? null) : null,
    };
  },

  subscribe: async (publicKey) => {
    // First, while the tap still counts: Safari ignores a question that comes later.
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;
    await navigator.serviceWorker.register("/sw.js");
    const worker = await navigator.serviceWorker.ready;
    const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
    return PushSubscriptionSchema.parse(subscription.toJSON());
  },

  unsubscribe: async () => {
    await (await registered())?.unsubscribe();
  },
};

let current = browserDevice;

export const Device = {
  current: (): PushDevice => current,
  use: (device: PushDevice): void => {
    current = device;
  },
} as const;
