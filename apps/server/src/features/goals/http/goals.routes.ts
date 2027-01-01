import {
  CreateGoalSchema,
  FinishGoalSchema,
  GoalIdSchema,
  LogWinSchema,
  SetStepSchema,
  StepIdSchema,
  UpdateGoalSchema,
} from "@voila/types";
import { Hono } from "hono";
import { z } from "zod";
import { GoalsService } from "#features/goals/http/goals.service";
import { body, params } from "#shared/http";

const fromAddress = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number);
const goalParams = params(z.object({ id: fromAddress.pipe(GoalIdSchema) }));
const stepParams = params(z.object({ id: fromAddress.pipe(GoalIdSchema), stepId: fromAddress.pipe(StepIdSchema) }));

export const goalsRoutes = new Hono()
  .get("/", async (c) => c.json(await GoalsService.list()))
  .post("/", body(CreateGoalSchema), async (c) => c.json(await GoalsService.create(c.req.valid("json")), 201))
  .post("/wins", body(LogWinSchema), async (c) => c.json(await GoalsService.logWin(c.req.valid("json")), 201))
  .put("/:id", goalParams, body(UpdateGoalSchema), async (c) =>
    c.json(await GoalsService.update(c.req.valid("param").id, c.req.valid("json"))),
  )
  .delete("/:id", goalParams, async (c) => {
    await GoalsService.remove(c.req.valid("param").id);
    return c.body(null, 204);
  })
  .put("/:id/finish", goalParams, body(FinishGoalSchema), async (c) =>
    c.json(await GoalsService.finish(c.req.valid("param").id, c.req.valid("json"))),
  )
  .delete("/:id/finish", goalParams, async (c) => c.json(await GoalsService.reopen(c.req.valid("param").id)))
  .put("/:id/steps/:stepId", stepParams, body(SetStepSchema), async (c) => {
    const { id, stepId } = c.req.valid("param");
    return c.json(await GoalsService.setStep(id, stepId, c.req.valid("json").done));
  });
