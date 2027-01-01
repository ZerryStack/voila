import {
  type AccessStatus,
  type AddCount,
  type AddEntry,
  type ApiError,
  type Backup,
  type CreateGoal,
  type FinishGoal,
  type Goal,
  type LogWin,
  PhotoId,
  type SetSomeday,
  type SetStep,
} from "@voila/types";
import { addHours } from "date-fns";
import { HttpResponse, http } from "msw";
import { makeEntry, makeFinishedGoal, makeGoal, makePhoto, makeStep, TODAY } from "#testing/factories";
import { BACKUP_DAYS, GOALS, PASSKEYS } from "#testing/fixtures";
import { drawPhoto } from "#testing/photo.mock";

const SIGNED_IN: AccessStatus = { state: "signed_in", locksAt: addHours(TODAY, 1).toISOString() };

const refused = (status: number, error: ApiError) => HttpResponse.json(error, { status });
const gone = () => refused(404, { code: "not_found", message: "That goal is gone." });

/**
 * What the server says in every story. The real gateway, collection and commands run on top of it. It remembers what a
 * story changes, and each story starts again with the same goals.
 */
export const apiHandlers = () => {
  const goals = new Map(GOALS.map((goal) => [String(goal.id), goal]));
  const change = async (id: string, apply: (goal: Goal) => Goal | Promise<Goal>, status = 200) => {
    const goal = goals.get(id);
    if (!goal) return gone();
    const changed = await apply(goal);
    goals.set(id, changed);
    return HttpResponse.json(changed, { status });
  };
  const add = (goal: Goal) => {
    goals.set(String(goal.id), goal);
    return HttpResponse.json(goal, { status: 201 });
  };

  return [
    http.get("/api/access", () => HttpResponse.json(SIGNED_IN)),
    http.post("/api/access/lock", () => new HttpResponse(null, { status: 204 })),
    http.get("/api/passkeys", () => HttpResponse.json(PASSKEYS)),
    http.delete("/api/passkeys/:id", () => new HttpResponse(null, { status: 204 })),
    http.get("/api/settings", () => HttpResponse.json({ lockAfter: "1_hour" })),
    http.put("/api/settings", () => HttpResponse.json(SIGNED_IN)),

    http.get("/api/goals", () => HttpResponse.json([...goals.values()])),
    http.post<never, CreateGoal>("/api/goals", async ({ request }) => {
      const { countTo, steps, ...goal } = await request.json();
      const counter = countTo === null ? null : { done: 0, target: countTo };
      return add(makeGoal({ ...goal, counter, steps: steps.map((text) => makeStep({ text })) }));
    }),
    http.post<never, LogWin>("/api/goals/wins", async ({ request }) => add(makeFinishedGoal(await request.json()))),
    http.post<never, Backup>("/api/goals/import", async ({ request }) => {
      const known = new Set([...goals.values()].map(({ title }) => title));
      const saved = (await request.json()).goals;
      const missing = saved.filter(({ title }) => !known.has(title));
      for (const goal of missing) {
        add(makeGoal({ ...goal, steps: goal.steps.map(makeStep), entries: goal.entries.map(makeEntry) }));
      }
      return HttpResponse.json({ added: missing.length, skipped: saved.length - missing.length });
    }),
    http.put<{ id: string }, FinishGoal>("/api/goals/:id/finish", ({ params, request }) =>
      change(params.id, async (goal) => ({ ...goal, ...(await request.json()), someday: false })),
    ),
    http.delete<{ id: string }>("/api/goals/:id/finish", ({ params }) =>
      change(params.id, (goal) => ({ ...goal, finishedOn: null })),
    ),
    http.put<{ id: string }, SetSomeday>("/api/goals/:id/someday", ({ params, request }) =>
      change(params.id, async (goal) => ({ ...goal, ...(await request.json()) })),
    ),
    http.put<{ id: string; stepId: string }, SetStep>("/api/goals/:id/steps/:stepId", ({ params, request }) =>
      change(params.id, async (goal) => {
        const { done } = await request.json();
        return {
          ...goal,
          steps: goal.steps.map((step) => (String(step.id) === params.stepId ? { ...step, done } : step)),
        };
      }),
    ),
    http.post<{ id: string }, AddCount>("/api/goals/:id/count", ({ params, request }) =>
      change(params.id, async (goal) => {
        const { by } = await request.json();
        return { ...goal, counter: goal.counter && { ...goal.counter, done: goal.counter.done + by } };
      }),
    ),
    http.post<{ id: string }, AddEntry>("/api/goals/:id/entries", ({ params, request }) =>
      change(
        params.id,
        async (goal) => ({ ...goal, entries: [...goal.entries, makeEntry(await request.json())] }),
        201,
      ),
    ),
    http.delete<{ id: string; entryId: string }>("/api/goals/:id/entries/:entryId", ({ params }) =>
      change(params.id, (goal) => ({
        ...goal,
        entries: goal.entries.filter(({ id }) => String(id) !== params.entryId),
      })),
    ),
    http.post<{ id: string }>("/api/goals/:id/photos", ({ params, request }) =>
      change(
        params.id,
        (goal) => {
          const size = new URL(request.url).searchParams;
          const photo = makePhoto({ width: Number(size.get("width")), height: Number(size.get("height")) });
          return { ...goal, photos: [...goal.photos, photo] };
        },
        201,
      ),
    ),
    http.delete<{ id: string; photoId: string }>("/api/goals/:id/photos/:photoId", ({ params }) =>
      change(params.id, (goal) => ({ ...goal, photos: goal.photos.filter(({ id }) => id !== params.photoId) })),
    ),
    http.delete<{ id: string }>("/api/goals/:id", ({ params }) => {
      goals.delete(params.id);
      return new HttpResponse(null, { status: 204 });
    }),

    http.get<{ id: string }>("/api/photos/:id", ({ params }) =>
      HttpResponse.text(drawPhoto(PhotoId(params.id)), { headers: { "Content-Type": "image/svg+xml" } }),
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
} as const;
