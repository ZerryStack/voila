import { applyMigrations } from "@netlify/database-dev";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import pg from "pg";

/**
 * A full Postgres server in Docker, with the real migrations applied. Ask it where it is: the host and port are
 * Docker's to choose. Server and browser tests use it, and run in GitHub Actions, because Netlify's builds have no Docker.
 */
export const startPostgres = async (migrations: string) => {
  const container = await new PostgreSqlContainer("postgres:17-alpine").start();
  const url = container.getConnectionUri();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const executor = {
      exec: (sql: string) => client.query(sql),
      query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await client.query(sql, params)).rows as T[] }),
    };
    await applyMigrations(
      {
        ...executor,
        transaction: async (work) => {
          await client.query("BEGIN");
          try {
            const result = await work(executor);
            await client.query("COMMIT");
            return result;
          } catch (error) {
            await client.query("ROLLBACK");
            throw error;
          }
        },
      },
      migrations,
    );
  } finally {
    await client.end();
  }
  return { url, stop: () => container.stop() };
};
