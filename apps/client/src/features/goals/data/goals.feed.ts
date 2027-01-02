import type { ChangeMessageOrDeleteKeyMessage, SyncConfig } from "@tanstack/react-db";
import { type Goal, type GoalChanges, GoalChangesSchema, type GoalId } from "@voila/types";
import { PendingFiles } from "#features/files";
import { Connection, type Request } from "#shared/api";
import { DeviceText } from "#shared/device-store";
import { CommandQueue } from "#shared/sync";

type Write = Parameters<SyncConfig<Goal, GoalId>["sync"]>[0];
type State = "loading" | "ready" | "failed";

const NAME = "goals";

/**
 * What the server has, as far as this device knows. It starts from the copy on the device, so there is something to show
 * without a connection, and then asks only for what is new.
 */
export const createGoalsFeed = (request: Request) => {
  let state: State = "loading";
  const listeners = new Set<() => void>();
  const setState = (next: State): void => {
    if (next === state) return;
    state = next;
    for (const listener of listeners) listener();
  };

  let out: Write | null = null;
  let version = 0;
  /** Whether the device has a copy yet. Having no goals is worth knowing too. */
  let copied = false;
  const here = new Map<GoalId, Goal>();
  let pulling: Promise<void> = Promise.resolve();

  const show = ({ goals, deleted }: Pick<GoalChanges, "goals" | "deleted">): void => {
    const nothingNew = goals.length === 0 && deleted.length === 0;
    if (!out || nothingNew) return;
    const messages: ChangeMessageOrDeleteKeyMessage<Goal, GoalId>[] = [];
    for (const goal of goals) {
      const isKnown = here.has(goal.id);
      messages.push({ type: isKnown ? "update" : "insert", value: goal });
      here.set(goal.id, goal);
    }
    for (const id of deleted) {
      const wasHere = here.delete(id);
      if (wasHere) messages.push({ type: "delete", key: id });
    }
    out.begin();
    for (const message of messages) out.write(message);
    out.commit();
  };

  const ready = (): void => {
    out?.markReady();
    setState("ready");
  };

  const pullOnce = async (): Promise<void> => {
    const from = out;
    let changes = await request<GoalChanges>("GET", `/goals?after=${version}`);
    const lockedMeanwhile = !out || out !== from;
    if (lockedMeanwhile) return;
    const wasReplaced = changes.version < version;
    if (wasReplaced) {
      // Not the history we knew: the database was replaced. Start again from nothing.
      changes = await request<GoalChanges>("GET", "/goals?after=0");
      const kept = new Set(changes.goals.map(({ id }) => id));
      changes = { ...changes, deleted: [...here.keys()].filter((id) => !kept.has(id)) };
    }
    const moved = changes.version !== version || !copied;
    version = changes.version;
    show(changes);
    ready();
    for (const { photos } of changes.goals) for (const { id } of photos) await PendingFiles.sent(id);
    copied = true;
    if (moved) await DeviceText.set(NAME, JSON.stringify({ version, goals: [...here.values()], deleted: [] }));
  };

  /** One at a time, so that an older answer can't arrive last. */
  const pull = (): Promise<void> => {
    const next = pulling.catch(() => {}).then(pullOnce);
    pulling = next;
    return next;
  };

  const tryPull = (): void => {
    const canSync = Connection.canSync();
    if (!canSync) return;
    pull().catch(() => {
      if (state !== "ready") setState("failed");
    });
  };

  const start = async (): Promise<void> => {
    await PendingFiles.load();
    const saved = await DeviceText.get(NAME);
    const copy = saved === null ? null : GoalChangesSchema.safeParse(JSON.parse(saved));
    if (copy?.success) {
      version = copy.data.version;
      copied = true;
      show(copy.data);
      ready();
    }
    await CommandQueue.start();
    const hasNothingToShow = !copy?.success && !Connection.canSync();
    if (hasNothingToShow) setState("failed");
    tryPull();
  };

  const sync: SyncConfig<Goal, GoalId> = {
    sync: (params) => {
      out = params;
      version = 0;
      copied = false;
      here.clear();
      setState("loading");
      void start();
      const stop = Connection.onWake(tryPull);
      return () => {
        stop();
        out = null;
        here.clear();
      };
    },
  };

  return {
    sync,
    pull,
    state: (): State => state,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
