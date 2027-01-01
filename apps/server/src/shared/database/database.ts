import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle } from "drizzle-orm/netlify-db";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { InjectionToken, inject } from "#di";

export type Database = NodePgDatabase;

export const databaseToken = new InjectionToken<Database>("Database");

const transaction = new AsyncLocalStorage<Database>();

/** Netlify's connection. The adapter picks a driver for where it runs; both answer the queries we use. */
export const connect = (): Database => drizzle() as unknown as Database;

/** The transaction we are inside, or the plain connection. Repositories always go through this. */
export const currentDb = (): Database => transaction.getStore() ?? inject(databaseToken);

/** Runs every write in `work` as one transaction. Inside another write(), it joins that one. */
export const write = <T>(work: () => Promise<T>): Promise<T> => {
  if (transaction.getStore()) return work();
  return inject(databaseToken).transaction((tx) => transaction.run(tx as unknown as Database, work));
};
