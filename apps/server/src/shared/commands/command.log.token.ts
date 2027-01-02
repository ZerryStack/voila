import { InjectionToken } from "#di";
import type { CommandLog } from "#shared/commands/command.log.port";

export const commandLogToken = new InjectionToken<CommandLog>("CommandLog");
