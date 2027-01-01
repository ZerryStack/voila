/**
 * Bundles the functions with Netlify's own bundler and calls them on Node, which is how they run once deployed. A
 * bundle can build cleanly and still crash on its first request, and no other test would notice.
 *
 *   bun run test:bundle
 */
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NetlifyDB } from "@netlify/database-dev";
import { zipFunctions } from "@netlify/zip-it-and-ship-it";

const root = join(import.meta.dir, "..");
const out = await mkdtemp(join(tmpdir(), "voila-functions-"));
const database = new NetlifyDB({ logger: () => {} });

// Netlify creates the database only when the package.json it builds from lists this. Without it a deploy succeeds, and
// then every request fails.
const { dependencies } = await Bun.file(join(root, "package.json")).json();
assert.ok(dependencies["@netlify/database"], "@netlify/database must be a dependency of the root package.json");

try {
  const NETLIFY_DB_URL = await database.start();
  await database.applyMigrations(join(root, "netlify/database/migrations"));
  const functions = await zipFunctions(join(root, "apps/server/src/functions"), out, {
    archiveFormat: "none",
    basePath: root,
    repositoryRoot: root,
  });
  assert.deepEqual(functions.map(({ name }) => name).sort(), ["access", "api", "sweep"]);

  const env = {
    PATH: process.env.PATH ?? "",
    SETUP_CODE: "a-code-for-the-bundle-test",
    URL: "https://voila.example",
    NETLIFY_DB_URL,
    NETLIFY_DB_DRIVER: "server",
  };
  const call = async (name: string, path: string) => {
    const file = join(out, name, "apps/server/src/functions", `${name}.mjs`);
    const script = `const { default: run } = await import(${JSON.stringify(file)});
      const response = await run(new Request("https://voila.example${path}"));
      console.log("RESULT" + JSON.stringify([response?.status ?? null, await response?.json()]));
      process.exit(0);`;
    const output = await Bun.$`node --input-type=module -e ${script}`.env(env).text();
    return JSON.parse(output.split("RESULT")[1] ?? "null");
  };

  assert.deepEqual(await call("access", "/api/access"), [200, { state: "needs_setup", locksAt: null }]);
  assert.equal((await call("api", "/api/goals"))[0], 401);
  assert.equal((await call("sweep", "/"))[0], null);
  console.log("✓ the bundled functions run on Node, against the database");
} finally {
  await database.stop();
  await rm(out, { recursive: true, force: true });
}
process.exit();
