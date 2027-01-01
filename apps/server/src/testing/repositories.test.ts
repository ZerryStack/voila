import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Goal, LocalDate } from "@voila/types";
import { addHours } from "date-fns";
import { DrizzleAccessRepository } from "#features/access/db";
import { DrizzleGoalRepository } from "#features/goals/db";
import { type GoalDraft, GoalEntity } from "#features/goals/domain";
import { write } from "#shared/database";
import { startTestDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const goals = new DrizzleGoalRepository();
const access = new DrizzleAccessRepository();
let server: Awaited<ReturnType<typeof startTestDatabase>>;

beforeAll(async () => {
  server = await startTestDatabase();
});
afterAll(() => server.stop());

const draft: GoalDraft = GoalEntity.create(
  { title: "Spanish A1", area: "learning", why: "Dinner", targetOn: LocalDate("2027-06-02"), steps: ["One", "Two"] },
  now,
);

test("a goal comes back exactly as it was saved", async () => {
  const saved = await write(() => goals.insert(draft));
  expect(await goals.list()).toEqual([saved]);
  expect(saved).toMatchObject({
    targetOn: "2027-06-02",
    createdAt: now.toISOString(),
    steps: [{ text: "One" }, { text: "Two" }],
  });
});

test("saving reorders, adds and removes steps, and touches no other goal", async () => {
  const other = await write(() => goals.insert(draft));
  const goal = await write(() => goals.insert(draft));
  const [one, two] = goal.steps as [Goal["steps"][number], Goal["steps"][number]];
  const steps = [
    { ...two, done: true },
    { id: null, text: "Three", done: false },
  ];
  const saved = await write(() => goals.save(goal.id, { ...goal, steps }));
  expect(saved.steps.map((step) => step.text)).toEqual(["Two", "Three"]);
  expect(saved.steps.some((step) => step.id === one.id)).toBe(false);
  expect(await goals.find(other.id)).toEqual(other);
});

test("a write that fails leaves nothing behind", async () => {
  const before = (await goals.list()).length;
  const failing = write(async () => {
    await goals.insert(draft);
    throw new Error("stop");
  });
  expect(failing).rejects.toThrow("stop");
  await failing.catch(() => {});
  expect(await goals.list()).toHaveLength(before);
});

test("the database allows one owner", async () => {
  expect(await access.createOwner("1_hour", now)).toBe(true);
  expect(await access.createOwner("1_day", now)).toBe(false);
  expect(await access.findOwner()).toEqual({ lockAfter: "1_hour" });
});

test("a challenge works once, for its own purpose, in time", async () => {
  await access.saveChallenge("a", "unlock", addHours(now, 1));
  await access.saveChallenge("b", "unlock", now);
  expect(await access.useChallenge("a", "setup", now)).toBe(false);
  const both = await Promise.all([access.useChallenge("a", "unlock", now), access.useChallenge("a", "unlock", now)]);
  expect(both.filter(Boolean)).toHaveLength(1);
  expect(await access.useChallenge("b", "unlock", now)).toBe(false);
});

test("removing a passkey ends its sessions, and sweep clears what is over", async () => {
  const credential = { credentialId: "c", publicKey: "k", counter: 0, transports: ["internal"] };
  const passkey = await access.addPasskey(credential, "iPhone", now);
  expect(await access.findPasskey("c")).toEqual(passkey);
  const session = { passkeyId: passkey.id, unlockedAt: now };
  await access.createSession({ ...session, tokenHash: "live", endsAt: addHours(now, 1) });
  await access.createSession({ ...session, tokenHash: "over", endsAt: now });
  await access.saveChallenge("old", "setup", now);
  expect(await access.sweep(now)).toEqual({ challenges: 1, sessions: 1 });
  await access.removePasskey(passkey.id);
  expect(await access.findSession("live")).toBeNull();
});
