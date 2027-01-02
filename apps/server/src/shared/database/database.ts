import { AsyncLocalStorage } from "node:async_hooks";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/netlify-db";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { InjectionToken, inject } from "#di";
import { syncState } from "#shared/database/schema";

export type Database = NodePgDatabase;

export const databaseToken = new InjectionToken<Database>("Database");
const database = () => inject(databaseToken);

const transaction = new AsyncLocalStorage<Database>();

/** Netlify's connection. The adapter picks a driver for where it runs; both answer the queries we use. */
export const connect = (): Database => drizzle() as unknown as Database;

/** The transaction we are inside, or the plain connection. Repositories always go through this. */
export const currentDb = (): Database => transaction.getStore() ?? database();

/** Runs every write in `work` as one transaction. Inside another write(), it joins that one. */
export const write = <T>(work: () => Promise<T>): Promise<T> => {
  const alreadyInOne = transaction.getStore() !== undefined;
  if (alreadyInOne) return work();
  return database().transaction((tx) => transaction.run(tx as unknown as Database, work));
};

/** Runs `work` so that it can fail on its own: what it wrote is undone, and the write() around it goes on. */
export const attemptWrite = <T>(work: () => Promise<T>): Promise<T> =>
  currentDb().transaction((tx) => transaction.run(tx as unknown as Database, work));

/**
 * The next version number, for stamping a change. It locks the one row that holds it until the write() is over, so
 * versions become visible in order and a device can never be told about 8 while 7 is still on its way.
 */
export const nextVersion = async (): Promise<number> => {
  const [row] = await currentDb()
    .insert(syncState)
    .values({ version: 1 })
    .onConflictDoUpdate({ target: syncState.id, set: { version: sql`${syncState.version} + 1` } })
    .returning({ version: syncState.version });
  if (!row) throw new Error("No version.");
  return row.version;
};

/** The last version anyone has been given. */
export const currentVersion = async (): Promise<number> => {
  const [row] = await currentDb().select({ version: syncState.version }).from(syncState);
  return row?.version ?? 0;
};
