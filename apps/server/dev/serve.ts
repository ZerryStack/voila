/**
 * Runs the API on this computer: the same function files Netlify runs, on a local Postgres that keeps its data in
 * .netlify/db. Pending migrations are applied first. `--fresh` starts with an empty database in memory.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { NetlifyDB } from "@netlify/database-dev";
import { reset } from "#di";

const root = join(import.meta.dir, "../../..");
const directory = join(root, ".netlify/db");
const fresh = Bun.argv.includes("--fresh");
const port = Number(process.env.API_PORT ?? 8888);

process.env.SITE_ORIGIN ??= "http://localhost:5173";
if (!process.env.SETUP_CODE) {
  console.error("Set SETUP_CODE first: copy .env.example to .env, then change the code.");
  process.exit(1);
}

if (!fresh) await mkdir(directory, { recursive: true });
const database = new NetlifyDB(fresh ? { logger: () => {} } : { directory, logger: () => {} });
process.env.NETLIFY_DB_URL = await database.start();
process.env.NETLIFY_DB_DRIVER = "server";
const applied = await database.applyMigrations(join(root, "netlify/database/migrations"));

// On Netlify each function has a process, and a registry, to itself. Here they share one.
const { default: access } = await import("#functions/access");
reset();
const { default: api } = await import("#functions/api");

Bun.serve({
  port,
  fetch: (request) => (/^\/api\/access(\/|$)/.test(new URL(request.url).pathname) ? access(request) : api(request)),
});
console.log(`API on http://localhost:${port}, ${applied.length} new migrations applied.`);
