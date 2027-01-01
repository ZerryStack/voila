import { provide, reset } from "#di";
import {
  accessRepoToken,
  FakeAccessRepository,
  FakePasskeyVerifier,
  passkeyVerifierToken,
} from "#features/access/domain";
import { CookieSessionGate } from "#features/access/http";
import { backupStoreToken, FakeBackupStore } from "#features/backups/domain";
import { FakeFileStore, fileStoreToken } from "#features/files/domain";
import { FakeGoalRepository, goalRepoToken } from "#features/goals/domain";
import { FakePushSender, FakeReminderRepository, pushSenderToken, reminderRepoToken } from "#features/reminders/domain";
import { commandLogToken, FakeCommandLog } from "#shared/commands";
import { configToken } from "#shared/config";
import { type Database, databaseToken } from "#shared/database";
import { clockToken, FakeClock } from "#shared/domain";
import { sessionGateToken } from "#shared/http";

export const ORIGIN = "https://voila.example";
export const SETUP_CODE = "a-long-setup-code";

/** Wires every token to a fake, and returns the ones a test may want to reach. */
export const setupFakes = (at = new Date("2027-01-01T12:00:00Z")) => {
  reset();
  const clock = new FakeClock(at);
  const access = new FakeAccessRepository();
  provide(clockToken, () => clock);
  provide(configToken, () => ({ setupCode: SETUP_CODE, origin: ORIGIN, domain: "voila.example" }));
  const database = { transaction: (work: (tx: unknown) => unknown) => work(database) } as unknown as Database;
  provide(databaseToken, () => database);
  provide(commandLogToken, () => new FakeCommandLog());
  provide(sessionGateToken, () => new CookieSessionGate());
  provide(accessRepoToken, () => access);
  provide(passkeyVerifierToken, () => new FakePasskeyVerifier());
  const goals = new FakeGoalRepository();
  const files = new FakeFileStore();
  const backups = new FakeBackupStore();
  const reminders = new FakeReminderRepository();
  const push = new FakePushSender();
  provide(goalRepoToken, () => goals);
  provide(fileStoreToken, () => files);
  provide(backupStoreToken, () => backups);
  provide(reminderRepoToken, () => reminders);
  provide(pushSenderToken, () => push);
  return { clock, access, goals, files, backups, reminders, push };
};
