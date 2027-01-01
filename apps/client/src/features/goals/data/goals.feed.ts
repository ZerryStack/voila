import type { ChangeMessageOrDeleteKeyMessage, SyncConfig } from "@tanstack/react-db";
import { type Goal, type GoalChanges, GoalChangesSchema, type GoalId } from "@voila/types";
import { PhotoFiles } from "#features/goals/data/photo-files";
import { Connection, type Request } from "#shared/api";
import { CommandQueue } from "#shared/sync";
import { VaultText } from "#shared/vault";

type Write = Parameters<SyncConfig<Goal, GoalId>["sync"]>[0];
type State = "loading" | "ready" | "failed";

const NAME = "goals";

/**
 * What the server has, as far as this device knows. It starts from the copy in the vault, so there is something to show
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
  /** Whether the vault has a copy yet. Having no goals is worth knowing too. */
  let copied = false;
  const here = new Map<GoalId, Goal>();
  let pulling: Promise<void> = Promise.resolve();

  const show = ({ goals, deleted }: Pick<GoalChanges, "goals" | "deleted">): void => {
    if (!out || (goals.length === 0 && deleted.length === 0)) return;
    const messages: ChangeMessageOrDeleteKeyMessage<Goal, GoalId>[] = [];
    for (const goal of goals) {
      messages.push({ type: here.has(goal.id) ? "update" : "insert", value: goal });
      here.set(goal.id, goal);
    }
    for (const id of deleted) if (here.delete(id)) messages.push({ type: "delete", key: id });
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
    if (out !== from || !out) return; // Locked while we waited.
    if (changes.version < version) {
      // Not the history we knew: the database was replaced. Start again from nothing.
      changes = await request<GoalChanges>("GET", "/goals?after=0");
      const kept = new Set(changes.goals.map(({ id }) => id));
      changes = { ...changes, deleted: [...here.keys()].filter((id) => !kept.has(id)) };
    }
    const moved = changes.version !== version || !copied;
    version = changes.version;
    show(changes);
    ready();
    for (const { photos } of changes.goals) for (const { id } of photos) await PhotoFiles.sent(id);
    copied = true;
    if (moved) await VaultText.set(NAME, JSON.stringify({ version, goals: [...here.values()], deleted: [] }));
  };

  /** One at a time, so that an older answer can't arrive last. */
  const pull = (): Promise<void> => {
    const next = pulling.catch(() => {}).then(pullOnce);
    pulling = next;
    return next;
  };

  const tryPull = (): void => {
    if (!Connection.canSync()) return;
    pull().catch(() => {
      if (state !== "ready") setState("failed");
    });
  };

  const start = async (): Promise<void> => {
    await PhotoFiles.load();
    const saved = await VaultText.get(NAME);
    const copy = saved === null ? null : GoalChangesSchema.safeParse(JSON.parse(saved));
    if (copy?.success) {
      version = copy.data.version;
      copied = true;
      show(copy.data);
      ready();
    }
    await CommandQueue.start();
    if (!copy?.success && !Connection.canSync()) setState("failed");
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
