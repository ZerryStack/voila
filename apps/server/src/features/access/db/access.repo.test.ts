import { beforeEach, expect, test } from "bun:test";
import { addHours } from "date-fns";
import { DrizzleAccessRepository } from "#features/access/db";
import { write } from "#shared/database";
import { setupDatabase } from "#testing";

const now = new Date("2027-01-01T12:00:00Z");
const access = new DrizzleAccessRepository();

beforeEach(() => setupDatabase(now));

test("the database allows one owner", async () => {
  expect(await access.createOwner("1_hour", now)).toBe(true);
  expect(await access.createOwner("1_day", now)).toBe(false);
  expect(await access.findOwner()).toEqual({ lockAfter: "1_hour" });
});

test("only one of two setups at once becomes the owner", async () => {
  const both = await Promise.all([1, 2].map(() => write(() => access.createOwner("1_hour", now))));
  expect(both.sort()).toEqual([false, true]);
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
