import { beforeEach, expect, test } from "bun:test";
import { commandBase } from "@voila/types";
import { z } from "zod";
import { type CommandHandlers, commandRoutes, defineCommands } from "#shared/commands";
import { BusinessLogicError } from "#shared/domain";
import { publicApp } from "#shared/http";
import { ORIGIN, setupFakes } from "#testing";

const done: string[] = [];
const say = z.object({ ...commandBase, type: z.literal("say"), text: z.string().min(1, "Say something.") });
const refuse = z.object({ ...commandBase, type: z.literal("refuse") });
const breakDown = z.object({ ...commandBase, type: z.literal("break") });
const talking = defineCommands(z.discriminatedUnion("type", [say, refuse, breakDown]), {
  say: async ({ text }) => void done.push(text),
  refuse: async () => {
    throw new BusinessLogicError("No.");
  },
  break: async () => {
    throw new Error("The database is gone.");
  },
});
const waving = defineCommands(z.object({ ...commandBase, type: z.literal("wave") }), {
  wave: async () => void done.push("wave"),
});

const appOf = (...features: CommandHandlers[]) => publicApp().route("/commands", commandRoutes(...features));
const make = (type: string, more: object = {}) => ({
  id: crypto.randomUUID(),
  issuedAt: "2027-01-01T12:00:00.000Z",
  type,
  ...more,
});
const send = async (commands: unknown[], app = appOf(talking, waving)) => {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  const response = await app.request("/api/commands", { method: "POST", headers, body: JSON.stringify({ commands }) });
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  setupFakes();
  done.length = 0;
});

test("each command goes to the feature that handles it, in order", async () => {
  const batch = [make("say", { text: "one" }), make("wave"), make("say", { text: "two" })];
  const { body } = await send(batch);
  expect(done).toEqual(["one", "wave", "two"]);
  expect(body.results).toEqual(batch.map(({ id }) => ({ id, status: "applied" })));
});

test("a command that arrives twice runs once, and gets the same answer", async () => {
  const [hello, no] = [make("say", { text: "hello" }), make("refuse")];
  const first = await send([hello, no]);
  expect(await send([hello, no])).toEqual(first);
  expect(done).toEqual(["hello"]);
});

test("one that is refused, wrong or unknown gets a reason and doesn't hold up the rest", async () => {
  const { body } = await send([make("refuse"), make("say", { text: "" }), make("dance"), make("wave")]);
  expect(body.results).toMatchObject([
    { status: "rejected", code: "rule_broken", message: "No." },
    { status: "rejected", code: "invalid_input", message: "Say something." },
    { status: "rejected", message: expect.stringContaining("Reload") },
    { status: "applied" },
  ]);
});

test("something unexpected is an error, so the device tries again", async () => {
  expect((await send([make("break")])).status).toBe(500);
});

test("a batch has to be a list of commands with IDs", async () => {
  expect((await send([])).status).toBe(400);
  expect((await send([{ type: "wave" }])).status).toBe(400);
});

test("two features can't handle one type", () => {
  expect(() => commandRoutes(waving, waving)).toThrow('"wave"');
});
