import { InjectionToken } from "#di";
import type { PushSender } from "#features/reminders/domain/push-sender.port";

export const pushSenderToken = new InjectionToken<PushSender>("PushSender");
