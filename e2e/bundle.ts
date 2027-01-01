/**
 * Bundles the functions with Netlify's own bundler and calls them on Node, which is how they run once deployed. A
 * bundle can build cleanly and still crash on its first request, and no other test would notice.
 *
 *   bun run test:bundle
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NetlifyDB } from "@netlify/database-dev";
import { zipFunctions } from "@netlify/zip-it-and-ship-it";
import { createCommand, makeCommand } from "@voila/domain/testing";
import { startBlobs } from "@voila/server/testing/blobs";
import pg from "pg";

const root = join(import.meta.dir, "..");
const out = await mkdtemp(join(tmpdir(), "voila-functions-"));
const files = await mkdtemp(join(tmpdir(), "voila-blobs-"));
const blobs = await startBlobs(files);
const database = new NetlifyDB({ logger: () => {} });
let databasePort = 0;

/**
 * In production the functions reach Postgres through Netlify's gateway: single queries over HTTP, and transactions over
 * a WebSocket. That is different code from the plain connection every other test uses, so this stands in for it.
 */
const gateway = Bun.serve<{ socket?: Awaited<ReturnType<typeof Bun.connect>>; waiting: Uint8Array[] }>({
  port: 0,
  fetch: async (request, server) => {
    const wantsSocket = new URL(request.url).pathname === "/socket";
    if (wantsSocket) {
      const upgraded = server.upgrade(request, { data: { waiting: [] } });
      return upgraded ? undefined : new Response(null, { status: 400 });
    }
    const { query, params } = (await request.json()) as { query: string; params: unknown[] };
    const client = new pg.Client({ host: "localhost", port: databasePort, user: "postgres", database: "postgres" });
    await client.connect();
    try {
      const asText = { getTypeParser: () => (value: unknown) => value };
      const result = await client.query({ text: query, values: params, rowMode: "array", types: asText as never });
      const { command, rowCount, fields, rows } = result;
      return Response.json({ command, rowCount, fields, rows, rowAsArray: true });
    } catch (error) {
      return Response.json({ message: (error as Error).message }, { status: 400 });
    } finally {
      await client.end();
    }
  },
  websocket: {
    open: async (ws) => {
      ws.data.socket = await Bun.connect({
        hostname: "localhost",
        port: databasePort,
        socket: { data: (_socket, data) => void ws.sendBinary(data), close: () => ws.close() },
      });
      for (const message of ws.data.waiting) ws.data.socket.write(message);
    },
    message: (ws, message) => {
      const bytes = typeof message === "string" ? new TextEncoder().encode(message) : new Uint8Array(message);
      if (ws.data.socket) ws.data.socket.write(bytes);
      else ws.data.waiting.push(bytes);
    },
    close: (ws) => void ws.data.socket?.end(),
  },
});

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
  assert.deepEqual(functions.map(({ name }) => name).sort(), ["access", "api", "backup", "remind", "sweep"]);

  const local = new URL(NETLIFY_DB_URL);
  databasePort = Number(local.port);
  const SETUP_CODE = "a-code-for-the-bundle-test";
  const env = {
    PATH: process.env.PATH ?? "",
    SETUP_CODE,
    NETLIFY_BLOBS_CONTEXT: blobs.NETLIFY_BLOBS_CONTEXT,
    SITE_ORIGIN: "https://voila.example",
    NETLIFY_DB_URL: `postgres://postgres:postgres@localhost:${local.port}${local.pathname}`,
  };
  const call = async (name: string, path: string, json?: unknown, cookie = "") => {
    const file = join(out, name, "apps/server/src/functions", `${name}.mjs`);
    const [driver] = await Array.fromAsync(
      new Bun.Glob("node_modules/**/@neondatabase/serverless/index.mjs").scan({ cwd: join(out, name), dot: true }),
    );
    assert.ok(driver, `${name} has no database driver in its bundle`);
    const init = json === undefined ? {} : { method: "POST", body: JSON.stringify(json) };
    const headers = { Origin: "https://voila.example", "Content-Type": "application/json", Cookie: cookie };
    const script = `
      const { neonConfig } = await import(${JSON.stringify(join(out, name, driver))});
      neonConfig.fetchEndpoint = () => "http://localhost:${gateway.port}/sql";
      neonConfig.wsProxy = () => "localhost:${gateway.port}/socket";
      neonConfig.useSecureWebSocket = false;
      neonConfig.pipelineTLS = false;
      neonConfig.pipelineConnect = false;
      const { default: run } = await import(${JSON.stringify(file)});
      const request = new Request("https://voila.example${path}", ${JSON.stringify({ ...init, headers })});
      const response = await run(request);
      console.log("RESULT" + JSON.stringify([response?.status ?? null, await response?.json()]));
      process.exit(0);`;
    const output = await Bun.$`node --input-type=module -e ${script}`.env(env).text();
    return JSON.parse(output.split("RESULT")[1] ?? "null");
  };

  assert.deepEqual(await call("access", "/api/access"), [200, { state: "needs_setup", locksAt: null }]);
  // Saves a challenge, so this one goes through a transaction.
  const [status, options] = await call("access", "/api/access/setup/start", { code: SETUP_CODE });
  assert.equal(status, 200);
  assert.ok(options.challenge);
  assert.equal((await call("api", "/api/goals"))[0], 401);

  // Signed in, to run commands through the production driver: each is a transaction with a savepoint inside.
  const token = "a-session-for-the-bundle-test";
  const hash = createHash("sha256").update(token).digest("hex");
  const client = new pg.Client({ host: "localhost", port: databasePort, user: "postgres", database: "postgres" });
  await client.connect();
  await client.query(`INSERT INTO passkeys (credential_id, public_key, counter, transports, label, created_at)
    VALUES ('c', 'k', 0, '[]', 'iPhone', now())`);
  await client.query(
    `INSERT INTO sessions (token_hash, passkey_id, unlocked_at, ends_at)
     SELECT $1, id, now(), now() + interval '1 hour' FROM passkeys`,
    [hash],
  );
  await client.end();
  const cookie = `__Host-voila=${token}`;
  const create = createCommand({ countTo: 12 });
  const batch = {
    commands: [create, makeCommand("goal.count", create.goalId, { by: 2 }), createCommand({ title: " " })],
  };
  const answer = await call("api", "/api/commands", batch, cookie);
  assert.deepEqual(
    answer[1].results.map(({ status: how }: { status: string }) => how),
    ["applied", "applied", "rejected"],
  );
  assert.deepEqual(
    await call("api", "/api/commands", batch, cookie),
    answer,
    "a batch sent twice gets the same answer",
  );
  const [, changes] = await call("api", "/api/goals?after=0", undefined, cookie);
  assert.deepEqual([changes.version, changes.goals.length, changes.goals[0].counter.done], [3, 1, 2]);
  for (const scheduled of ["sweep", "backup", "remind"]) assert.equal((await call(scheduled, "/"))[0], null);
  const saved = await Array.fromAsync(new Bun.Glob("**/20??-??-??").scan({ cwd: files }));
  assert.ok(saved.length > 0, "the backup was not written to Blobs");
  console.log("✓ the bundled functions run on Node, against the database");
} finally {
  await gateway.stop(true);
  await database.stop();
  await blobs.stop();
  await rm(files, { recursive: true, force: true });
  await rm(out, { recursive: true, force: true });
}
process.exit();
