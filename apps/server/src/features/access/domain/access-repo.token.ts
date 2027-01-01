import { InjectionToken } from "#di";
import type { AccessRepository } from "#features/access/domain/access-repo";

export const accessRepoToken = new InjectionToken<AccessRepository>("AccessRepository");
