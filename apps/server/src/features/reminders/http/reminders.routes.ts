import { TurnOffRemindersSchema, TurnOnRemindersSchema } from "@voila/types";
import { Hono } from "hono";
import { RemindersService } from "#features/reminders/http/reminders.service";
import { body } from "#shared/http";

export const remindersRoutes = new Hono()
  .get("/", async (c) => c.json(await RemindersService.status()))
  .put("/", body(TurnOnRemindersSchema), async (c) => {
    await RemindersService.turnOn(c.req.valid("json"));
    return c.body(null, 204);
  })
  .delete("/", body(TurnOffRemindersSchema), async (c) => {
    await RemindersService.turnOff(c.req.valid("json").endpoint);
    return c.body(null, 204);
  });
