import {
  NonRetriableError,
  type OfflineConfig,
  type OfflineExecutor,
  type OnlineDetector,
  type StorageAdapter,
  startOfflineExecutor,
} from "@tanstack/offline-transactions";
import type { Collection, Transaction } from "@tanstack/react-db";
import type { Command, CommandId, CommandResult, CommandResults } from "@voila/types";
import { Connection, Memory, request } from "#shared/api";
import { DeviceStore, DeviceText } from "#shared/device-store";
import { createQueueOwner } from "#shared/sync/queue-owner";
import { SyncStatus } from "#shared/sync/sync-status";

/** What a feature hands in so that its commands can be shown at once and sent later. The server has its counterpart. */
export interface CommandTarget<C extends Command = Command> {
  handles(command: Command): command is C;
  // biome-ignore lint/suspicious/noExplicitAny: the queue never looks inside a collection.
  collection: Collection<any, any, any, any, any>;
  /** Works out what the command does. Throws a RuleError when it can't be done. Returns what shows it on screen. */
  prepare(command: C): () => void;
  /** Sent ahead of the command itself, like the picture for a photo. Absent or null when there is nothing. */
  ahead?(command: C): Promise<void> | null;
  /** Gets what the server has now, so that what is shown stays when the command is no longer pending. */
  pull(): Promise<void>;
  /** What to call the thing the command was about, if it is refused. */
  about(command: C): string;
}

const BATCH = 50;
const OUTBOX = "outbox/";
const SEND = "send";

const targets: CommandTarget[] = [];
let running: { executor: OfflineExecutor; stop: () => void } | null = null;
/** Changes made on this page that are still on their way. */
const live = new Set<Transaction>();
/** Answers that came back in a batch, for commands whose turn hasn't come yet. */
const answers = new Map<CommandId, CommandResult>();

const targetOf = (command: Command): CommandTarget => {
  const target = targets.find(({ handles }) => handles(command));
  if (!target) throw new Error(`Nothing handles "${command.type}".`);
  return target;
};

/** Keeps the queue on the device, and counts what is in it. */
const storage = (): { adapter: StorageAdapter; close: () => void } => {
  const rows = new Set<string>();
  let closed = false;
  const check = () => {
    if (closed) throw new Error("Voilà is locked.");
  };
  const count = () => SyncStatus.setWaiting(rows.size);
  const adapter: StorageAdapter = {
    get: async (key) => {
      check();
      return DeviceText.get(OUTBOX + key);
    },
    set: async (key, value) => {
      check();
      await DeviceText.set(OUTBOX + key, value);
      rows.add(key);
      count();
    },
    delete: async (key) => {
      check();
      await DeviceStore.delete(OUTBOX + key);
      rows.delete(key);
      count();
    },
    keys: async () => {
      check();
      const keys = (await DeviceStore.names(OUTBOX)).map((name) => name.slice(OUTBOX.length));
      for (const key of keys) rows.add(key);
      count();
      return keys;
    },
    clear: async () => {
      check();
      for (const name of await DeviceStore.names(OUTBOX)) await DeviceStore.delete(name);
      rows.clear();
      count();
    },
  };
  return {
    adapter,
    close: () => {
      closed = true;
    },
  };
};

const detector = (): OnlineDetector => {
  const stops = new Set<() => void>();
  return {
    subscribe: (callback) => {
      const stop = Connection.onWake(callback);
      stops.add(stop);
      return stop;
    },
    notifyOnline: Connection.wake,
    isOnline: Connection.canSync,
    dispose: () => {
      for (const stop of stops) stop();
    },
  };
};

const commandOf = (row: { metadata?: Record<string, unknown> }): Command => row.metadata?.command as Command;

/** Everything behind `first` in the queue that can go along with it, so a long offline day is one request, not fifty. */
const batchFrom = async (first: Command): Promise<Command[]> => {
  const rows = running ? await running.executor.peekOutbox().catch(() => []) : [];
  const queued = rows
    .filter(({ outboxPhase }) => !outboxPhase)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map(commandOf);
  const at = queued.findIndex(({ id }) => id === first.id);
  const batch = [first];
  for (const command of at < 0 ? [] : queued.slice(at + 1)) {
    const isFull = batch.length === BATCH;
    const needsAhead = Boolean(targetOf(command).ahead?.(command));
    const ends = isFull || needsAhead;
    if (ends) break;
    batch.push(command);
  }
  return batch;
};

const send = async (command: Command): Promise<CommandResult> => {
  const target = targetOf(command);
  await target.ahead?.(command);
  const batch = await batchFrom(command);
  const { results } = await request<CommandResults>("POST", "/commands", { commands: batch });
  for (const result of results) answers.set(result.id, result);
  for (const touched of new Set(batch.map(targetOf))) await touched.pull();
  const answer = answers.get(command.id);
  if (!answer) throw new Error("The server didn't answer for this command.");
  return answer;
};

const deliver = async ({ transaction }: Parameters<OfflineConfig["mutationFns"][string]>[0]): Promise<void> => {
  const command = commandOf(transaction);
  const answer = answers.get(command.id) ?? (await send(command));
  answers.delete(command.id);
  if (answer.status === "applied") return;
  await SyncStatus.addProblem({ id: command.id, about: targetOf(command).about(command), message: answer.message });
  throw new NonRetriableError(answer.message);
};

const start = (): OfflineExecutor => {
  if (running) return running.executor;
  const { adapter, close } = storage();
  const executor = startOfflineExecutor({
    collections: Object.fromEntries(targets.map(({ collection }) => [collection.id, collection])),
    mutationFns: { [SEND]: deliver },
    storage: adapter,
    onlineDetector: detector(),
    leaderElection: createQueueOwner(),
    // A refusal is final. Anything else is worth another try, for as long as it takes.
    shouldRetry: (error) => !(error instanceof NonRetriableError),
  });
  running = {
    executor,
    stop: () => {
      close();
      executor.dispose();
    },
  };
  return executor;
};

/**
 * Where every change goes. A command is shown at once, kept on this device, and sent in order as soon as the server can
 * be reached, even if that is after a restart.
 */
export const CommandQueue = {
  register: <C extends Command>(target: CommandTarget<C>): void =>
    void targets.push(target as unknown as CommandTarget),

  /** Picks up what was left from last time. */
  start: async (): Promise<void> => {
    await SyncStatus.load();
    await start().waitForInit();
  },

  /** Resolves once the command is on screen. Throws a RuleError if it can't be done, and then nothing is queued. */
  submit: async (command: Command): Promise<void> => {
    const executor = start();
    await executor.waitForInit();
    const show = targetOf(command).prepare(command);
    const transaction = executor.createOfflineTransaction({
      mutationFnName: SEND,
      idempotencyKey: command.id,
      metadata: { command },
      autoCommit: false,
    });
    const change = transaction.mutate(show) as unknown as Transaction;
    live.add(change);
    const settled = () => void live.delete(change);
    // A refusal is already on the list of problems, and taken off the screen.
    change.when("settled").then(settled, settled);
    void Promise.resolve(transaction.commit()).catch(() => {});
  },

  /** On locking. What is waiting stays on the device, and nothing stays on the page. */
  stop: (): void => {
    running?.stop();
    running = null;
    for (const change of live) change.rollback({ isSecondaryRollback: true });
    live.clear();
    answers.clear();
    SyncStatus.clear();
  },
} as const;

// Before the collections are emptied, so that nothing is left holding on to them.
Memory.onForget(CommandQueue.stop);
