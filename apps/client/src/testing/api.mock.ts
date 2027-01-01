import type { AccessStatus, ApiError, FinishGoal, LogWin, SetStep } from "@voila/types";
import { addHours } from "date-fns";
import { HttpResponse, http } from "msw";
import { makeFinishedGoal, TODAY } from "#testing/factories";
import { GOALS, PASSKEYS } from "#testing/fixtures";

const SIGNED_IN: AccessStatus = { state: "signed_in", locksAt: addHours(TODAY, 1).toISOString() };

const refused = (status: number, error: ApiError) => HttpResponse.json(error, { status });
const findGoal = (id: unknown) => GOALS.find((goal) => String(goal.id) === id);
const gone = () => refused(404, { code: "not_found", message: "That goal is gone." });

/** What the server says in every story. The real gateway, collection and commands run on top of it. */
export const apiHandlers = [
  http.get("/api/access", () => HttpResponse.json(SIGNED_IN)),
  http.post("/api/access/lock", () => new HttpResponse(null, { status: 204 })),
  http.get("/api/passkeys", () => HttpResponse.json(PASSKEYS)),
  http.delete("/api/passkeys/:id", () => new HttpResponse(null, { status: 204 })),
  http.get("/api/settings", () => HttpResponse.json({ lockAfter: "1_hour" })),
  http.put("/api/settings", () => HttpResponse.json(SIGNED_IN)),

  http.get("/api/goals", () => HttpResponse.json(GOALS)),
  http.post<never, LogWin>("/api/goals/wins", async ({ request }) =>
    HttpResponse.json(makeFinishedGoal(await request.json()), { status: 201 }),
  ),
  http.put<{ id: string }, FinishGoal>("/api/goals/:id/finish", async ({ params, request }) => {
    const goal = findGoal(params.id);
    return goal ? HttpResponse.json({ ...goal, ...(await request.json()) }) : gone();
  }),
  http.put<{ id: string; stepId: string }, SetStep>("/api/goals/:id/steps/:stepId", async ({ params, request }) => {
    const goal = findGoal(params.id);
    if (!goal) return gone();
    const { done } = await request.json();
    const steps = goal.steps.map((step) => (String(step.id) === params.stepId ? { ...step, done } : step));
    return HttpResponse.json({ ...goal, steps });
  }),
  http.delete("/api/goals/:id", () => new HttpResponse(null, { status: 204 })),

  // Last, so it only sees what nothing else answered. Otherwise Storybook's own server would send back a page.
  http.all("/api/*", ({ request }) =>
    refused(501, { code: "failed", message: `No mock for ${request.method} ${new URL(request.url).pathname}` }),
  ),
];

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
