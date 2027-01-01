import { LocalDateSchema } from "@voila/types";
import { Hono } from "hono";
import { z } from "zod";
import { BackupsService } from "#features/backups/http/backups.service";
import { params } from "#shared/http";

/** Restoring one is an import like any other, so it goes through the goals routes. */
export const backupsRoutes = new Hono()
  .get("/", async (c) => c.json(await BackupsService.days()))
  .get("/:day", params(z.object({ day: LocalDateSchema })), async (c) =>
    c.json(await BackupsService.get(c.req.valid("param").day)),
  );
