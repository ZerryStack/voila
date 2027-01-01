import { inject } from "#di";
import { accessRepoToken } from "#features/access/domain";
import { write } from "#shared/database";
import { clockToken } from "#shared/domain";

/** Tidies up challenges and sessions that are over. Nothing relies on it: both are refused by their dates anyway. */
export const sweep = (): Promise<{ challenges: number; sessions: number }> =>
  write(() => inject(accessRepoToken).sweep(inject(clockToken).now()));
