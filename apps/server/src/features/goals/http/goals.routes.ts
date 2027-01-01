import { BackupSchema, PhotoIdSchema } from "@voila/types";
import { Hono } from "hono";
import { z } from "zod";
import { PhotoEntity } from "#features/goals/domain";
import { GoalsService } from "#features/goals/http/goals.service";
import { body, file, params, query } from "#shared/http";

const since = query(z.object({ after: z.coerce.number().int().min(0).default(0) }));
const photo = file("image/jpeg", PhotoEntity.MOST_BYTES, "That photo is too big.");
const onePhoto = params(z.object({ id: PhotoIdSchema }));

/** Reading goals. Changing one is a command. */
export const goalsRoutes = new Hono()
  .get("/", since, async (c) => c.json(await GoalsService.changes(c.req.valid("query").after)))
  .post("/import", body(BackupSchema), async (c) => c.json(await GoalsService.importBackup(c.req.valid("json"))));

export const photosRoutes = new Hono()
  /** The browser may keep a copy, but must ask each time, so the session is always checked. A photo never changes. */
  .get("/:id", onePhoto, async (c) => {
    const { id } = c.req.valid("param");
    const headers = { ETag: `"${id}"`, "Cache-Control": "private, no-cache" };
    if (c.req.header("If-None-Match")?.includes(headers.ETag)) return c.body(null, 304, headers);
    return c.body(await GoalsService.photo(id), 200, { ...headers, "Content-Type": "image/jpeg" });
  })
  .put("/:id", onePhoto, photo, async (c) => {
    await GoalsService.storePhoto(c.req.valid("param").id, await c.req.arrayBuffer());
    return c.body(null, 204);
  });
