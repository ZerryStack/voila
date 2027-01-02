import { GoalRules, RuleError } from "@voila/domain";
import {
  type AccessStatus,
  type ApiError,
  type Backup,
  type CommandResult,
  type CommandResults,
  FileId,
  type Goal,
  type GoalChanges,
  type GoalCommand,
  GoalCommandSchema,
  type GoalId,
  type SubmitCommands,
} from "@voila/types";
import { addHours } from "date-fns";
import { HttpResponse, http } from "msw";
import { makeFinishedGoal, TODAY } from "#testing/factories";
import { BACKUP_DAYS, GOALS, PASSKEYS } from "#testing/fixtures";
import { drawPhoto } from "#testing/photo.mock";

const SIGNED_IN: AccessStatus = { state: "signed_in", locksAt: addHours(TODAY, 1).toISOString() };

const refused = (status: number, error: ApiError) => HttpResponse.json(error, { status });
/**
 * What the server says in every story. The real collection, queue and commands run on top of it, and it runs the real
 * rules. It remembers what a story changes, and each story starts again with the same goals.
 */
export const apiHandlers = (start: readonly Goal[] = GOALS) => {
  const goals = new Map(start.map((goal) => [goal.id, goal]));
  const versions = new Map(start.map(({ id }) => [id, 1]));
  const deleted = new Map<GoalId, number>();
  let version = 1;
  const keep = (goal: Goal) => {
    goals.set(goal.id, goal);
    versions.set(goal.id, ++version);
  };
  const run = (input: unknown): CommandResult => {
    const command = GoalCommandSchema.parse(input);
    try {
      const before = goals.get(command.goalId) ?? null;
      const after = GoalRules.apply(before, command, TODAY);
      const isGone = !after && goals.delete(command.goalId);
      if (after) keep(after);
      else if (isGone) deleted.set(command.goalId, ++version);
      return { id: command.id, status: "applied" };
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      return { id: command.id, status: "rejected", code: error.code, message: error.message };
    }
  };

  return [
    http.get("/api/access", () => HttpResponse.json(SIGNED_IN)),
    http.post("/api/access/lock", () => new HttpResponse(null, { status: 204 })),
    http.get("/api/passkeys", () => HttpResponse.json(PASSKEYS)),
    http.delete("/api/passkeys/:id", () => new HttpResponse(null, { status: 204 })),
    http.get("/api/settings", () => HttpResponse.json({ lockAfter: "1_hour" })),
    http.put("/api/settings", () => HttpResponse.json(SIGNED_IN)),

    http.get("/api/goals", ({ request }) => {
      const after = Number(new URL(request.url).searchParams.get("after") ?? 0);
      return HttpResponse.json<GoalChanges>({
        version,
        goals: [...goals.values()].filter(({ id }) => (versions.get(id) ?? 0) > after),
        deleted: [...deleted].filter(([, at]) => at > after).map(([id]) => id),
      });
    }),
    http.post<never, SubmitCommands>("/api/commands", async ({ request }) =>
      HttpResponse.json<CommandResults>({ results: (await request.json()).commands.map(run) }),
    ),
    http.post<never, Backup>("/api/goals/import", async ({ request }) => {
      const known = new Set([...goals.values()].map(({ title }) => title));
      const saved = (await request.json()).goals;
      const missing = saved.filter(({ title }) => !known.has(title));
      for (const goal of missing)
        keep(
          GoalRules.restore(
            goal,
            () => crypto.randomUUID(),
            () => true,
          ),
        );
      return HttpResponse.json({ added: missing.length, skipped: saved.length - missing.length });
    }),

    http.put("/api/files/:id", () => new HttpResponse(null, { status: 204 })),
    http.get<{ id: string }>("/api/files/:id", ({ params }) =>
      HttpResponse.text(drawPhoto(FileId(params.id)), { headers: { "Content-Type": "image/svg+xml" } }),
    ),
    http.get("/api/backups", () => HttpResponse.json(BACKUP_DAYS)),
    http.get("/api/backups/:day", () =>
      HttpResponse.json({
        app: "voila",
        savedOn: BACKUP_DAYS[0],
        goals: [...GOALS, makeFinishedGoal({ title: "Ran a 10K" })],
      }),
    ),
    http.get("/api/reminders", () => HttpResponse.json({ publicKey: "key", endpoints: [] })),

    // Last, so it only sees what nothing else answered. Otherwise Storybook's own server would send back a page.
    http.all("/api/*", ({ request }) =>
      refused(501, { code: "failed", message: `No mock for ${request.method} ${new URL(request.url).pathname}` }),
    ),
  ];
};

type Method = "get" | "post" | "put" | "delete";

/** Handlers a story adds in `beforeEach`, with `msw.use(...)`, to change what the server says. */
export const MockApi = {
  get: (path: `/${string}`, body: unknown) => http.get(`/api${path}`, () => HttpResponse.json(body as never)),

  /** A rule said no, in words written for the person. */
  refuse: (method: Method, path: `/${string}`, message: string) =>
    http[method](`/api${path}`, () => refused(409, { code: "rule_broken", message })),

  /** The session is over. */
  signOut: (method: Method, path: `/${string}`) =>
    http[method](`/api${path}`, () => refused(401, { code: "not_signed_in", message: "Unlock Voilà to continue." })),

  offline: (path: `/${string}`) => http.get(`/api${path}`, () => HttpResponse.error()),

  /** An account with these goals instead of the usual ones. */
  goals: (goals: readonly Goal[]) => apiHandlers(goals),

  /** The server knows something this device doesn't, and says no to one kind of command. */
  refuseCommand: (type: GoalCommand["type"], message: string) =>
    http.post<never, SubmitCommands>("/api/commands", async ({ request }) =>
      HttpResponse.json<CommandResults>({
        results: (await request.json()).commands.map((command) =>
          command.type === type
            ? { id: command.id, status: "rejected", code: "rule_broken", message }
            : { id: command.id, status: "applied" },
        ),
      }),
    ),

  /** Changes can't be sent for now. */
  commandsDown: () => http.post("/api/commands", () => HttpResponse.error()),
} as const;
