import { useSyncExternalStore } from "react";
import { z } from "zod";
import { DeviceText } from "#shared/device-store";

/** A change the server wouldn't make. It stays on screen until the person has seen it. */
const ProblemSchema = z.object({ id: z.string(), about: z.string(), message: z.string() });
export type Problem = z.infer<typeof ProblemSchema>;

interface Status {
  /** Changes made here that the server hasn't confirmed. */
  waiting: number;
  problems: Problem[];
}

const PROBLEMS = "problems";
const NONE: Status = { waiting: 0, problems: [] };
let status = NONE;
const listeners = new Set<() => void>();
const set = (change: Partial<Status>): void => {
  status = { ...status, ...change };
  for (const listener of listeners) listener();
};
const setProblems = (problems: Problem[]): Promise<void> => {
  set({ problems });
  return DeviceText.set(PROBLEMS, JSON.stringify(problems));
};

export const SyncStatus = {
  setWaiting: (waiting: number): void => set({ waiting }),

  /** Once a goal is gone, every later change to it fails for the same reason. Saying so once is enough. */
  addProblem: (problem: Problem): Promise<void> => {
    const same = status.problems.some(({ about, message }) => about === problem.about && message === problem.message);
    return same ? Promise.resolve() : setProblems([...status.problems, problem]);
  },
  dismiss: (id: string): Promise<void> => setProblems(status.problems.filter((problem) => problem.id !== id)),

  load: async (): Promise<void> => {
    const saved = z.array(ProblemSchema).safeParse(JSON.parse((await DeviceText.get(PROBLEMS)) ?? "[]"));
    set({ problems: saved.success ? saved.data : [] });
  },
  clear: (): void => set(NONE),
} as const;

export const useSyncStatus = (): Status =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
  );
