import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { provide, reset } from "#di";
import { DrizzleAccessRepository } from "#features/access/db";
import { accessRepoToken } from "#features/access/domain";
import { FakeFileStore, fileStoreToken } from "#features/files/domain";
import { DrizzleGoalRepository } from "#features/goals/db";
import { goalRepoToken } from "#features/goals/domain";
import { DrizzleReminderRepository } from "#features/reminders/db";
import { reminderRepoToken } from "#features/reminders/domain";
import { commandLogToken, DrizzleCommandLog } from "#shared/commands";
import { configToken } from "#shared/config";
import { type Database, databaseToken } from "#shared/database";
import { clockToken, FakeClock } from "#shared/domain";
import { ORIGIN, SETUP_CODE } from "#testing/harness";
import { startPostgres } from "#testing/postgres";

let running: { pool: pg.Pool; stop: () => Promise<void> } | undefined;

export const startDatabase = async (): Promise<void> => {
  const postgres = await startPostgres(new URL("../../../../netlify/database/migrations", import.meta.url).pathname);
  // Several connections, so that two writes at once really are at once.
  const pool = new pg.Pool({ connectionString: postgres.url, max: 8 });
  running = {
    pool,
    stop: async () => {
      await pool.end();
      await postgres.stop();
    },
  };
};

export const stopDatabase = async (): Promise<void> => running?.stop();

/** Empties the database and wires the real repositories to it. Files go to a fake. Call it in `beforeEach`. */
export const setupDatabase = async (at = new Date("2027-01-01T12:00:00Z")): Promise<void> => {
  if (!running) throw new Error("No database. Run server tests with `bun run test`, or from apps/server.");
  const { pool } = running;
  await pool.query(
    "TRUNCATE owner, passkeys, challenges, sessions, goals, commands, sync_state, push_keys, push_subscriptions RESTART IDENTITY CASCADE",
  );
  reset();
  provide(configToken, () => ({ setupCode: SETUP_CODE, origin: ORIGIN, domain: "voila.example" }));
  provide(clockToken, () => new FakeClock(at));
  provide(databaseToken, () => drizzle({ client: pool }) as unknown as Database);
  provide(commandLogToken, () => new DrizzleCommandLog());
  provide(goalRepoToken, () => new DrizzleGoalRepository());
  provide(fileStoreToken, () => new FakeFileStore());
  provide(reminderRepoToken, () => new DrizzleReminderRepository());
  provide(accessRepoToken, () => new DrizzleAccessRepository());
};
