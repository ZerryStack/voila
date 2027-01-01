import { provide } from "#di/di";
import { SimpleWebAuthnPasskeyVerifier } from "#features/access/adapters";
import { DrizzleAccessRepository } from "#features/access/db";
import { accessRepoToken, passkeyVerifierToken } from "#features/access/domain";
import { CookieSessionGate } from "#features/access/http";
import { DrizzleGoalRepository } from "#features/goals/db";
import { goalRepoToken } from "#features/goals/domain";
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
  provide(sessionGateToken, () => new CookieSessionGate());

  provide(accessRepoToken, () => new DrizzleAccessRepository());
  provide(passkeyVerifierToken, () => new SimpleWebAuthnPasskeyVerifier());

  provide(goalRepoToken, () => new DrizzleGoalRepository());
}
