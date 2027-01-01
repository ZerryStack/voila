import { BackupSchema } from "@voila/types";
import { Hono } from "hono";
import { z } from "zod";
import { GoalsService } from "#features/goals/http/goals.service";
import { body, query } from "#shared/http";

const since = query(z.object({ after: z.coerce.number().int().min(0).default(0) }));

/** Reading goals. Changing one is a command. */
export const goalsRoutes = new Hono()
  .get("/", since, async (c) => c.json(await GoalsService.changes(c.req.valid("query").after)))
  .post("/import", body(BackupSchema), async (c) => c.json(await GoalsService.importBackup(c.req.valid("json"))));
