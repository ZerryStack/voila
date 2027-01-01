import {
  AddCountSchema,
  AddEntrySchema,
  BackupSchema,
  CreateGoalSchema,
  EntryIdSchema,
  FinishGoalSchema,
  GoalIdSchema,
  LogWinSchema,
  PhotoIdSchema,
  PhotoSizeSchema,
  SetSomedaySchema,
  SetStepSchema,
  StepIdSchema,
  UpdateGoalSchema,
} from "@voila/types";
import { Hono } from "hono";
import { z } from "zod";
import { PhotoEntity } from "#features/goals/domain";
import { GoalsService } from "#features/goals/http/goals.service";
import { body, file, params, query } from "#shared/http";

const fromAddress = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number);
const goalParams = params(z.object({ id: fromAddress.pipe(GoalIdSchema) }));
const stepParams = params(z.object({ id: fromAddress.pipe(GoalIdSchema), stepId: fromAddress.pipe(StepIdSchema) }));
const entryParams = params(z.object({ id: fromAddress.pipe(GoalIdSchema), entryId: fromAddress.pipe(EntryIdSchema) }));
const photoParams = params(z.object({ id: fromAddress.pipe(GoalIdSchema), photoId: PhotoIdSchema }));
const photo = file("image/jpeg", PhotoEntity.MOST_BYTES, "That photo is too big.");

export const goalsRoutes = new Hono()
  .get("/", async (c) => c.json(await GoalsService.list()))
  .post("/", body(CreateGoalSchema), async (c) => c.json(await GoalsService.create(c.req.valid("json")), 201))
  .post("/wins", body(LogWinSchema), async (c) => c.json(await GoalsService.logWin(c.req.valid("json")), 201))
  .post("/import", body(BackupSchema), async (c) => c.json(await GoalsService.importBackup(c.req.valid("json"))))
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
  })
  .put("/:id/someday", goalParams, body(SetSomedaySchema), async (c) =>
    c.json(await GoalsService.setSomeday(c.req.valid("param").id, c.req.valid("json").someday)),
  )
  .post("/:id/count", goalParams, body(AddCountSchema), async (c) =>
    c.json(await GoalsService.count(c.req.valid("param").id, c.req.valid("json").by)),
  )
  .post("/:id/entries", goalParams, body(AddEntrySchema), async (c) =>
    c.json(await GoalsService.addEntry(c.req.valid("param").id, c.req.valid("json")), 201),
  )
  .delete("/:id/entries/:entryId", entryParams, async (c) => {
    const { id, entryId } = c.req.valid("param");
    return c.json(await GoalsService.removeEntry(id, entryId));
  })
  .post("/:id/photos", goalParams, query(PhotoSizeSchema), photo, async (c) =>
    c.json(await GoalsService.addPhoto(c.req.valid("param").id, c.req.valid("query"), await c.req.arrayBuffer()), 201),
  )
  .delete("/:id/photos/:photoId", photoParams, async (c) => {
    const { id, photoId } = c.req.valid("param");
    return c.json(await GoalsService.removePhoto(id, photoId));
  });

const onePhoto = params(z.object({ id: PhotoIdSchema }));

export const photosRoutes = new Hono()
  /** The browser may keep a copy, but must ask each time, so the session is always checked. A photo never changes. */
  .get("/:id", onePhoto, async (c) => {
    const { id } = c.req.valid("param");
    const headers = { ETag: `"${id}"`, "Cache-Control": "private, no-cache" };
    if (c.req.header("If-None-Match")?.includes(headers.ETag)) return c.body(null, 304, headers);
    return c.body(await GoalsService.photo(id), 200, { ...headers, "Content-Type": "image/jpeg" });
  })
  .put("/:id", onePhoto, photo, async (c) => {
    await GoalsService.restorePhoto(c.req.valid("param").id, await c.req.arrayBuffer());
    return c.body(null, 204);
  });
