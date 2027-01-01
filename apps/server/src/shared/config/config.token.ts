import { InjectionToken } from "#di";
import type { Config } from "#shared/config/config";

export const configToken = new InjectionToken<Config>("Config");
