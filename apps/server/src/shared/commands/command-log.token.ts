import { InjectionToken } from "#di";
import type { CommandLog } from "#shared/commands/command-log";

export const commandLogToken = new InjectionToken<CommandLog>("CommandLog");
