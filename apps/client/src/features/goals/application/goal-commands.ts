import type {
  AddEntry,
  CreateGoal,
  EntryId,
  FinishGoal,
  Goal,
  GoalId,
  LogWin,
  PhotoId,
  StepId,
  UpdateGoal,
} from "@voila/types";
import { shrinkPhoto } from "#features/goals/application/shrink-photo";
import { goalsCollection } from "#features/goals/data";
import { strings } from "#features/goals/language";
import { request } from "#shared/api";
import { attempt } from "#shared/toast";

/** Writes the server's answer into the collection, so every screen shows it without asking again. */
const keep = async (goal: Goal): Promise<Goal> => {
  await goalsCollection.preload();
  await goalsCollection.utils.writeUpsert(goal);
  return goal;
};

/** What I can do with a goal. Each says so itself when it fails, and returns null. */
export const GoalCommands = {
  create: (input: CreateGoal) => attempt(async () => keep(await request<Goal>("POST", "/goals", input))),
  logWin: (input: LogWin) => attempt(async () => keep(await request<Goal>("POST", "/goals/wins", input))),
  update: (id: GoalId, input: UpdateGoal) =>
    attempt(async () => keep(await request<Goal>("PUT", `/goals/${id}`, input))),
  finish: (id: GoalId, input: FinishGoal) =>
    attempt(async () => keep(await request<Goal>("PUT", `/goals/${id}/finish`, input))),
  reopen: (id: GoalId) => attempt(async () => keep(await request<Goal>("DELETE", `/goals/${id}/finish`))),

  remove: (id: GoalId) =>
    attempt(async () => {
      await request("DELETE", `/goals/${id}`);
      await goalsCollection.utils.writeDelete(id);
      return id;
    }),

  /** Shows at once, and goes back if the server says no. */
  setStep: (id: GoalId, stepId: StepId, done: boolean) =>
    attempt(async () => {
      const change = goalsCollection.update(id, (draft) => {
        const step = draft.steps.find((candidate) => candidate.id === stepId);
        if (step) step.done = done;
      });
      await change.when("settled");
      return id;
    }),

  /** Shows at once, like a step. */
  count: (id: GoalId, by: 1 | -1) =>
    attempt(async () => {
      const change = goalsCollection.update(id, (draft) => {
        if (draft.counter) draft.counter.done = Math.max(0, draft.counter.done + by);
      });
      await change.when("settled");
      return id;
    }),

  setSomeday: (id: GoalId, someday: boolean) =>
    attempt(async () => keep(await request<Goal>("PUT", `/goals/${id}/someday`, { someday }))),

  addEntry: (id: GoalId, input: AddEntry) =>
    attempt(async () => keep(await request<Goal>("POST", `/goals/${id}/entries`, input))),
  removeEntry: (id: GoalId, entryId: EntryId) =>
    attempt(async () => keep(await request<Goal>("DELETE", `/goals/${id}/entries/${entryId}`))),

  addPhoto: (id: GoalId, file: Blob) =>
    attempt(async () => {
      const { image, size } = await shrinkPhoto(file);
      return keep(await request<Goal>("POST", `/goals/${id}/photos?width=${size.width}&height=${size.height}`, image));
    }, strings.t("photos.unreadable")),
  removePhoto: (id: GoalId, photoId: PhotoId) =>
    attempt(async () => keep(await request<Goal>("DELETE", `/goals/${id}/photos/${photoId}`))),
} as const;
