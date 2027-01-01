/**
 * Runs the API on this computer: the same function files Netlify runs, on a local Postgres that keeps its data in
 * .netlify/db, with photos and backups in .netlify/blobs. Pending migrations are applied first. With DATABASE_URL set, it uses that database as it is instead.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { NetlifyDB } from "@netlify/database-dev";
import { reset } from "#di";
import { startBlobs } from "#testing/blobs";

const port = Number(process.env.API_PORT ?? 8888);

process.env.SITE_ORIGIN ??= "http://localhost:5173";
if (!process.env.SETUP_CODE) {
  console.error("Set SETUP_CODE first: copy .env.example to .env, then change the code.");
  process.exit(1);
}

const startLocalDatabase = async (): Promise<string> => {
  const root = join(import.meta.dir, "../../..");
  const directory = join(root, ".netlify/db");
  await mkdir(directory, { recursive: true });
  const database = new NetlifyDB({ directory, logger: () => {} });
  const url = await database.start();
  const applied = await database.applyMigrations(join(root, "netlify/database/migrations"));
  console.log(`${applied.length} new migrations applied.`);
  return url;
};

process.env.NETLIFY_DB_URL = process.env.DATABASE_URL ?? (await startLocalDatabase());
process.env.NETLIFY_DB_DRIVER = "server";

const files = process.env.BLOBS_DIRECTORY ?? join(import.meta.dir, "../../../.netlify/blobs");
await mkdir(files, { recursive: true });
process.env.NETLIFY_BLOBS_CONTEXT = (await startBlobs(files)).NETLIFY_BLOBS_CONTEXT;

// On Netlify each function has a process, and a registry, to itself. Here they share one.
const { default: access } = await import("#functions/access");
reset();
const { default: api } = await import("#functions/api");

Bun.serve({
  port,
  fetch: (request) => {
    const isPublic = /^\/api\/access(\/|$)/.test(new URL(request.url).pathname);
    return isPublic ? access(request) : api(request);
  },
});
console.log(`API on http://localhost:${port}`);
