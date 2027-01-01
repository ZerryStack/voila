import { beforeEach, expect, test } from "bun:test";
import { FileRules } from "@voila/domain";
import { createCommand, makeCommand, winCommand } from "@voila/domain/testing";
import { BackupSchema, type Goal, type GoalCommand, GoalId, LocalDate, StepId } from "@voila/types";
import { inject } from "#di";
import { FilesService } from "#features/files/http/files.service";
import { goalRepoToken } from "#features/goals/domain";
import { goalCommands } from "#features/goals/http";
import { GoalsService } from "#features/goals/http/goals.service";
import { commandRoutes } from "#shared/commands";
import { publicApp } from "#shared/http";
import { ORIGIN, setupDatabase } from "#testing";

const goalRepo = () => inject(goalRepoToken);

const now = new Date("2027-01-01T12:00:00Z");
const app = publicApp().route("/commands", commandRoutes(goalCommands));

const submit = async (...commands: GoalCommand[]) => {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  const response = await app.request("/api/commands", { method: "POST", headers, body: JSON.stringify({ commands }) });
  return ((await response.json()) as { results: { status: string; message?: string }[] }).results;
};
const list = () => goalRepo().list();
const uuid = () => crypto.randomUUID();

beforeEach(() => setupDatabase(now));

test("everything done to a goal while offline arrives in one batch", async () => {
  const steps = [{ id: StepId(uuid()), text: "Join the pool" }];
  const create = createCommand({ steps, countTo: 2 });
  const { goalId } = create;
  const results = await submit(
    create,
    makeCommand("step.setDone", goalId, { stepId: steps[0]?.id ?? StepId(""), done: true }),
    makeCommand("goal.count", goalId, { by: 1 }),
    makeCommand("goal.finish", goalId, { finishedOn: LocalDate("2026-12-31"), note: "Cold." }),
  );
  expect(results.map(({ status }) => status)).toEqual(["applied", "applied", "applied", "applied"]);
  expect(await list()).toMatchObject([{ finishedOn: "2026-12-31", counter: { done: 1 }, steps: [{ done: true }] }]);
});

test("the same batch sent twice at the same moment happens once", async () => {
  const create = createCommand({ countTo: 12 });
  const batch = [create, makeCommand("goal.count", create.goalId, { by: 1 })];
  const [first, second] = await Promise.all([submit(...batch), submit(...batch)]);
  expect(first).toEqual(second);
  expect(await list()).toMatchObject([{ counter: { done: 1 } }]);
});

test("counting and ticking at the same moment on two devices all counts", async () => {
  const steps = ["One", "Two", "Three"].map((text) => ({ id: StepId(uuid()), text }));
  const create = createCommand({ countTo: 12, steps });
  await submit(create);
  await Promise.all([
    ...steps.map(({ id }) => submit(makeCommand("step.setDone", create.goalId, { stepId: id, done: true }))),
    ...[1, 1, 1].map((by) => submit(makeCommand("goal.count", create.goalId, { by }))),
  ]);
  const [goal] = (await list()) as [Goal];
  expect(goal.counter?.done).toBe(3);
  expect(goal.steps.every(({ done }) => done)).toBe(true);
});

test("a deleted goal stays deleted, whatever a slow device says", async () => {
  const create = createCommand();
  await submit(create, makeCommand("goal.delete", create.goalId, {}));
  const late = makeCommand("goal.finish", create.goalId, { finishedOn: LocalDate("2026-12-31"), note: "" });
  const [finish, again] = await submit(late, createCommand({}, create.goalId));
  expect(finish).toMatchObject({ status: "rejected", message: "That goal is gone." });
  expect(again).toMatchObject({ status: "rejected", message: "That goal was deleted." });
  expect(await list()).toEqual([]);
});

test("a photo has to arrive before the goal that gets it", async () => {
  const create = createCommand();
  const photo = { id: FileRules.newId(now), width: 4, height: 3 };
  const add = () => makeCommand("photo.add", create.goalId, { photo });
  expect((await submit(create, add()))[1]).toMatchObject({ status: "rejected" });
  await FilesService.upload(photo.id, new Uint8Array([0xff, 0xd8, 0xff]).buffer);
  expect(await submit(add())).toMatchObject([{ status: "applied" }]);
  expect((await list())[0]?.photos).toEqual([photo]);
});

test("mistakes are explained in words", async () => {
  const [blank, missing] = await submit(createCommand({ title: "  " }), makeCommand("goal.reopen", GoalId(uuid()), {}));
  expect(blank).toMatchObject({ status: "rejected", code: "invalid_input", message: "Give the goal a name." });
  expect(missing).toMatchObject({ status: "rejected", code: "not_found" });
});

test("a backup brings back what is missing, once", async () => {
  const win = winCommand({ note: "Rain" });
  await submit(win);
  const [{ id: _id, ...saved }] = (await list()) as [Goal];
  const backup = BackupSchema.parse({ app: "voila", savedOn: "2027-01-01", goals: [saved] });
  expect(await GoalsService.importBackup(backup)).toEqual({ added: 0, skipped: 1 });
  await submit(makeCommand("goal.delete", win.goalId, {}));
  expect(await GoalsService.importBackup(backup)).toEqual({ added: 1, skipped: 0 });
  expect(await list()).toMatchObject([{ title: "Ran a 10K", note: "Rain" }]);
});
