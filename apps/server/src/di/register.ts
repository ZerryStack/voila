import { provide } from "#di/di";
import { SimpleWebAuthnPasskeyVerifier } from "#features/access/adapters";
import { DrizzleAccessRepository } from "#features/access/db";
import { accessRepoToken, passkeyVerifierToken } from "#features/access/domain";
import { CookieSessionGate } from "#features/access/http";
import { NetlifyBlobsBackupStore } from "#features/backups/adapters";
import { backupStoreToken } from "#features/backups/domain";
import { NetlifyBlobsFileStore } from "#features/files/adapters";
import { fileStoreToken } from "#features/files/domain";
import { DrizzleGoalRepository } from "#features/goals/db";
import { goalRepoToken } from "#features/goals/domain";
import { WebPushSender } from "#features/reminders/adapters";
import { DrizzleReminderRepository } from "#features/reminders/db";
import { pushSenderToken, reminderRepoToken } from "#features/reminders/domain";
import { commandLogToken, DrizzleCommandLog } from "#shared/commands";
import { configToken, readConfig } from "#shared/config";
import { connect, databaseToken } from "#shared/database";
import { clockToken, SystemClock } from "#shared/domain";
import { sessionGateToken } from "#shared/http";

/**
 * The composition root: the only place that wires a token to its real implementation. Each function entry point calls
 * it once, when it loads. Tests call setupFakes() instead.
 */
export function register(): void {
  provide(clockToken, () => new SystemClock());
  provide(configToken, () => readConfig(process.env));
  provide(databaseToken, connect);
  provide(commandLogToken, () => new DrizzleCommandLog());
  provide(sessionGateToken, () => new CookieSessionGate());

  provide(accessRepoToken, () => new DrizzleAccessRepository());
  provide(passkeyVerifierToken, () => new SimpleWebAuthnPasskeyVerifier());

  provide(goalRepoToken, () => new DrizzleGoalRepository());
  provide(fileStoreToken, () => new NetlifyBlobsFileStore());

  provide(backupStoreToken, () => new NetlifyBlobsBackupStore());

  provide(reminderRepoToken, () => new DrizzleReminderRepository());
  provide(pushSenderToken, () => new WebPushSender());
}
