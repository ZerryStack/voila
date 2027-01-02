import { expect, test } from "bun:test";
import { EntryId, FileId, type Goal, type GoalCommand, LocalDate, StepId } from "@voila/types";
import { GoalRules } from "#rules/goal.rules";
import { createCommand, makeCommand, winCommand } from "#testing";

const now = new Date("2027-01-01T18:00:00Z");
const step = (text: string) => ({ id: StepId(crypto.randomUUID()), text });
const [join, swim] = [step("Join the pool"), step("Swim 500 m")];
const run = (goal: Goal | null, ...commands: GoalCommand[]): Goal => {
  const after = commands.reduce<Goal | null>((before, command) => GoalRules.apply(before, command, now), goal);
  if (!after) throw new Error("The goal is gone.");
  return after;
};
const goal = run(null, createCommand({ steps: [join, swim] }));
const finish = (day: string, note = "") => makeCommand("goal.finish", goal.id, { finishedOn: LocalDate(day), note });
const edit = (changes: object, steps: object = {}) =>
  makeCommand("goal.edit", goal.id, { changes, steps: { added: [], renamed: [], removed: [], ...steps } });

test("a goal can be finished with steps still open, and finishing again changes the date and note", () => {
  const first = run(goal, finish("2026-12-30", "First"));
  expect(first).toMatchObject({ finishedOn: "2026-12-30", steps: goal.steps });
  expect(run(first, finish("2026-12-31", "Edited"))).toMatchObject({ finishedOn: "2026-12-31", note: "Edited" });
});

test("tomorrow in UTC may be today for the person, but the day after can't be", () => {
  expect(run(goal, finish("2027-01-02")).finishedOn).toBe(LocalDate("2027-01-02"));
  expect(() => run(goal, finish("2027-01-03"))).toThrow("hasn't happened yet");
  expect(() => run(null, winCommand({ finishedOn: LocalDate("2028-01-01") }))).toThrow("hasn't happened yet");
});

test("reopening keeps the note", () => {
  const reopened = run(goal, finish("2027-01-01", "Slow."), makeCommand("goal.reopen", goal.id, {}));
  expect(reopened).toMatchObject({ finishedOn: null, note: "Slow." });
});

test("edits made on two devices both survive when they are about different things", () => {
  const after = run(goal, edit({ title: "Swim 2 km" }), edit({ why: "For my back" }));
  expect(after).toMatchObject({ title: "Swim 2 km", why: "For my back", area: "health" });
});

test("editing steps keeps ticks and order, and a step that is gone stays gone", () => {
  const ticked = run(goal, makeCommand("step.setDone", goal.id, { stepId: join.id, done: true }));
  const goggles = step("Buy goggles");
  const steps = { added: [goggles], renamed: [{ ...join, text: "Join the city pool" }], removed: [swim.id] };
  const after = run(ticked, edit({}, steps), edit({}, { renamed: [{ ...swim, text: "Swim 600 m" }] }));
  expect(after.steps).toEqual([
    { id: join.id, text: "Join the city pool", done: true },
    { ...goggles, done: false },
  ]);
});

test("counting on two devices adds up, past the target but never below zero", () => {
  const counted = run(null, createCommand({ countTo: 2 }));
  const count = (by: number) => makeCommand("goal.count", counted.id, { by });
  expect(run(counted, count(2), count(1)).counter).toEqual({ done: 3, target: 2 });
  expect(run(counted, count(-1)).counter?.done).toBe(0);
  expect(() => run(goal, count(1))).toThrow("isn't counted");
});

test("changing what a goal counts to keeps the count, and leaving it out changes nothing", () => {
  const counted = run(null, createCommand({ countTo: 12 }));
  const at3 = run(counted, makeCommand("goal.count", counted.id, { by: 3 }));
  expect(run(at3, edit({ countTo: 20 })).counter).toEqual({ done: 3, target: 20 });
  expect(run(at3, edit({ title: "Read" })).counter).toEqual({ done: 3, target: 12 });
  expect(run(at3, edit({ countTo: null })).counter).toBeNull();
});

test("deleting wins over whatever comes after, and deleting twice is fine", () => {
  const remove = makeCommand("goal.delete", goal.id, {});
  expect(GoalRules.apply(goal, remove, now)).toBeNull();
  expect(GoalRules.apply(null, remove, now)).toBeNull();
  expect(() => GoalRules.apply(null, edit({ title: "Late" }), now)).toThrow("gone");
});

test("a someday goal starts when it is finished, and a finished one can't wait", () => {
  const someday = run(null, createCommand({ someday: true }));
  const done = run(someday, finish("2027-01-01"));
  expect(done.someday).toBe(false);
  expect(() => run(done, makeCommand("goal.setSomeday", goal.id, { someday: true }))).toThrow("already done");
});

test("notes are kept by day, whatever order they arrive in", () => {
  const entry = (day: string, text: string) =>
    makeCommand("entry.add", goal.id, { entryId: EntryId(crypto.randomUUID()), writtenOn: LocalDate(day), text });
  const after = run(goal, entry("2026-12-20", "b"), entry("2026-12-01", "a"), entry("2026-12-20", "c"));
  expect(after.entries.map(({ text }) => text)).toEqual(["a", "b", "c"]);
});

test("a goal has room for six photos", () => {
  const photo = (time: number) =>
    makeCommand("photo.add", goal.id, { photo: { id: FileId(`${time}-x`), width: 4, height: 3 } });
  const full = run(goal, ...[1, 2, 3, 4, 5, 6].map(photo));
  expect(() => run(full, photo(7))).toThrow("6 photos");
});

test("a goal made offline keeps the time it was made, unless the clock runs fast", () => {
  const at = (issuedAt: string) => run(null, { ...createCommand(), issuedAt }).createdAt;
  expect(at("2026-12-25T08:00:00.000Z")).toBe("2026-12-25T08:00:00.000Z");
  expect(at("2030-01-01T00:00:00.000Z")).toBe(now.toISOString());
});

test.each([
  [{}, "isInProgress"],
  [{ someday: true }, "isSomeday"],
  [{ finishedOn: LocalDate("2027-01-01") }, "isFinished"],
  [{ finishedOn: LocalDate("2027-01-01"), someday: true }, "isFinished"],
] as const)("a goal with %o is one thing only", (over, expected) => {
  const one = { ...goal, ...over };
  const all = ["isInProgress", "isSomeday", "isFinished"] as const;
  expect(all.filter((status) => GoalRules[status](one))).toEqual([expected]);
});

test("there is room until the limit, and not at it", () => {
  const photo = { id: FileId("1-photo"), width: 1, height: 1 };
  expect(GoalRules.hasRoomForStep(Array(49).fill(null))).toBe(true);
  expect(GoalRules.hasRoomForStep(Array(50).fill(null))).toBe(false);
  expect(GoalRules.hasRoomForPhoto({ photos: Array(5).fill(photo) })).toBe(true);
  expect(GoalRules.hasRoomForPhoto({ photos: Array(6).fill(photo) })).toBe(false);
});
