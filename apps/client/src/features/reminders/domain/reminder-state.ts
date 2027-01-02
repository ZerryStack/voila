/** What this browser can do, and has done, about notifications. */
export interface DeviceFacts {
  supported: boolean;
  /** An iPhone or iPad, where only a site on the Home Screen may send notifications. */
  appleMobile: boolean;
  permission: NotificationPermission;
  /** Where it listens, once it does. */
  endpoint: string | null;
}

/**
 * add_to_home_screen: it would work from the Home Screen. blocked: the person said no before, and only their device's
 * settings can change that. unsupported: this browser can't.
 */
export type ReminderState = "on" | "off" | "blocked" | "add_to_home_screen" | "unsupported";

export const Reminders = {
  /** Both sides have to agree: the device listens, and the server knows where. */
  state: (device: DeviceFacts, endpoints: readonly string[]): ReminderState => {
    if (!device.supported) return device.appleMobile ? "add_to_home_screen" : "unsupported";
    if (device.permission === "denied") return "blocked";
    const bothAgree = device.endpoint !== null && endpoints.includes(device.endpoint);
    return bothAgree ? "on" : "off";
  },
} as const;
