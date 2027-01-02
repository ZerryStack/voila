import { beforeEach, describe, expect, test } from "bun:test";
import type { Ceremony } from "@voila/types";
import { addMinutes } from "date-fns";
import { FakePasskeyVerifier } from "#features/access/domain";
import { passkeyRoutes, publicAccessRoutes, settingsRoutes } from "#features/access/http";
import { backupsRoutes } from "#features/backups/http";
import { filesRoutes } from "#features/files/http";
import { goalCommands, goalsRoutes } from "#features/goals/http";
import { remindersRoutes } from "#features/reminders/http";
import { commandRoutes } from "#shared/commands";
import { privateApp, publicApp } from "#shared/http";
import { ORIGIN, SETUP_CODE, setupFakes } from "#testing";

const open = publicApp().route("/access", publicAccessRoutes);
const closed = privateApp()
  .route("/commands", commandRoutes(goalCommands))
  .route("/goals", goalsRoutes)
  .route("/files", filesRoutes)
  .route("/backups", backupsRoutes)
  .route("/reminders", remindersRoutes)
  .route("/passkeys", passkeyRoutes)
  .route("/settings", settingsRoutes);

let fakes: ReturnType<typeof setupFakes>;
let cookie = "";
beforeEach(() => {
  fakes = setupFakes();
  cookie = "";
});

const send = async (method: string, path: string, json?: unknown, origin: string | null = ORIGIN) => {
  const headers = new Headers({
    Cookie: cookie,
    ...(json === undefined ? {} : { "Content-Type": "application/json" }),
  });
  if (origin) headers.set("Origin", origin);
  const isPublic = path.startsWith("/access");
  const app = isPublic ? open : closed;
  const response = await app.request(`/api${path}`, { method, headers, body: JSON.stringify(json) });
  const set = response.headers.get("Set-Cookie");
  if (set) cookie = set.split(";")[0] ?? "";
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, set, headers: response.headers };
};

const setUp = async () => {
  const { body } = await send("POST", "/access/setup/start", { code: SETUP_CODE });
  return send("POST", "/access/setup/finish", { label: "iPhone", response: FakePasskeyVerifier.answer(body) });
};

const unlock = async (id = "phone", extra: Ceremony = {}) => {
  const { body } = await send("POST", "/access/unlock/start");
  return send("POST", "/access/unlock/finish", FakePasskeyVerifier.answer(body, id, extra));
};

describe("a stranger", () => {
  test("is refused by every route in the private function", async () => {
    const routes = [...new Set(closed.routes.filter((r) => r.method !== "ALL").map((r) => `${r.method} ${r.path}`))];
    expect(routes.length).toBeGreaterThan(10);
    for (const route of routes) {
      const [method = "", path = ""] = route.split(" ");
      const { status, body } = await send(
        method,
        path.replace("/api", "").replace(/:\w+/g, "1"),
        method === "GET" ? undefined : {},
      );
      expect([route, status, body.code]).toEqual([route, 401, "not_signed_in"]);
    }
  });

  test("can reach exactly these routes, and no others", () => {
    const routes = new Set(open.routes.filter((r) => r.method !== "ALL").map((r) => `${r.method} ${r.path}`));
    expect([...routes].sort()).toEqual([
      "GET /api/access",
      "POST /api/access/lock",
      "POST /api/access/setup/finish",
      "POST /api/access/setup/start",
      "POST /api/access/unlock/finish",
      "POST /api/access/unlock/start",
    ]);
  });

  test("with a made-up cookie is still a stranger", async () => {
    cookie = "__Host-voila=made-up";
    expect((await send("GET", "/goals")).status).toBe(401);
  });
});

describe("setup", () => {
  test("needs the right code", async () => {
    expect((await send("GET", "/access")).body.state).toBe("needs_setup");
    expect((await send("POST", "/access/setup/start", { code: "a-wrong-setup-code" })).status).toBe(409);
  });

  test("signs the owner in with a cookie scripts can't read", async () => {
    const { status, set } = await setUp();
    expect(status).toBe(200);
    expect(set).toStartWith("__Host-voila=");
    for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/"]) expect(set).toContain(flag);
    expect((await send("GET", "/goals")).body).toMatchObject({ goals: [] });
  });

  test("works once, even with the right code", async () => {
    await setUp();
    expect((await send("POST", "/access/setup/start", { code: SETUP_CODE })).body.message).toContain("already set up");
  });

  test("that was started twice only finishes once", async () => {
    const first = await send("POST", "/access/setup/start", { code: SETUP_CODE });
    const second = await send("POST", "/access/setup/start", { code: SETUP_CODE });
    const finish = (options: Ceremony, id: string) =>
      send("POST", "/access/setup/finish", { label: "x", response: FakePasskeyVerifier.answer(options, id) });
    expect((await finish(first.body, "mine")).status).toBe(200);
    expect((await finish(second.body, "theirs")).status).toBe(409);
    expect(await fakes.access.listPasskeys()).toHaveLength(1);
  });
});

describe("unlocking", () => {
  beforeEach(async () => {
    await setUp();
    await send("POST", "/access/lock");
  });

  test("works with my passkey, and locking ends it", async () => {
    expect((await send("GET", "/access")).body.state).toBe("locked");
    expect((await unlock()).status).toBe(200);
    const mine = cookie;
    expect((await send("GET", "/goals")).status).toBe(200);
    await send("POST", "/access/lock");
    cookie = mine;
    expect((await send("GET", "/goals")).status).toBe(401);
  });

  test("refuses an unknown passkey and a forged answer", async () => {
    expect((await unlock("stranger")).status).toBe(409);
    expect((await unlock("phone", { forged: true })).status).toBe(409);
  });

  test("refuses the same answer twice, and an answer that is too late", async () => {
    const { body } = await send("POST", "/access/unlock/start");
    const answer = FakePasskeyVerifier.answer(body);
    expect((await send("POST", "/access/unlock/finish", answer)).status).toBe(200);
    expect((await send("POST", "/access/unlock/finish", answer)).status).toBe(409);
    const late = await send("POST", "/access/unlock/start");
    fakes.clock.time = addMinutes(fakes.clock.time, 6);
    expect((await send("POST", "/access/unlock/finish", FakePasskeyVerifier.answer(late.body))).status).toBe(409);
  });

  test("a setup answer can't be used to unlock", async () => {
    await fakes.access.saveChallenge("other", "setup", addMinutes(fakes.clock.time, 5));
    expect(
      (await send("POST", "/access/unlock/finish", FakePasskeyVerifier.answer({ challenge: "other" }))).status,
    ).toBe(409);
  });
});

describe("a session", () => {
  beforeEach(setUp);

  test("ends an hour after unlocking, however much it is used", async () => {
    fakes.clock.time = addMinutes(fakes.clock.time, 59);
    expect((await send("GET", "/goals")).status).toBe(200);
    fakes.clock.time = addMinutes(fakes.clock.time, 1);
    expect((await send("GET", "/goals")).status).toBe(401);
  });

  test("a shorter lock time applies from the last unlock", async () => {
    fakes.clock.time = addMinutes(fakes.clock.time, 20);
    await send("PUT", "/settings", { lockAfter: "15_minutes" });
    expect((await send("GET", "/goals")).status).toBe(401);
  });

  test("can't be used from another site", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect((await send("POST", "/goals/wins", {}, origin)).body.code).toBe("wrong_origin");
    }
  });

  test("is never cached", async () => {
    expect((await send("GET", "/goals")).headers.get("Cache-Control")).toBe("no-store");
  });
});

test("the only passkey stays, and removing one ends its sessions", async () => {
  await setUp();
  const [phone] = (await send("GET", "/passkeys")).body;
  expect((await send("DELETE", `/passkeys/${phone.id}`)).status).toBe(409);
  const { body } = await send("POST", "/passkeys/start");
  const backup = { label: "Backup", response: FakePasskeyVerifier.answer(body, "backup") };
  expect((await send("POST", "/passkeys", backup)).status).toBe(201);
  expect((await send("DELETE", `/passkeys/${phone.id}`)).status).toBe(204);
  expect((await send("GET", "/goals")).status).toBe(401);
  expect((await unlock("backup")).status).toBe(200);
});

test("an answer that comes too late is refused", async () => {
  await setUp();
  const { body } = await send("POST", "/access/unlock/start");
  fakes.clock.time = addMinutes(fakes.clock.now(), 5);
  const late = await send("POST", "/access/unlock/finish", FakePasskeyVerifier.answer(body, "phone"));
  expect([late.status, late.body.message]).toEqual([409, "That took too long. Try again."]);
});
