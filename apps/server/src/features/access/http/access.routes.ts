import {
  AccessSettingsSchema,
  type AccessStatus,
  CeremonySchema,
  NewPasskeySchema,
  PasskeyIdSchema,
  SetupCodeSchema,
} from "@voila/types";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { AccessService, type Unlocked } from "#features/access/http/access.service";
import { SessionCookie } from "#features/access/http/session-cookie";
import { body, params } from "#shared/http";

const signedIn = (c: Context, { token, endsAt }: Unlocked) => {
  SessionCookie.write(c, token, endsAt);
  return c.json<AccessStatus>({ state: "signed_in", locksAt: endsAt.toISOString() });
};

const passkeyParams = params(
  z.object({
    id: z
      .string()
      .regex(/^\d{1,9}$/)
      .transform(Number)
      .pipe(PasskeyIdSchema),
  }),
);

/** Everything a visitor can call before unlocking. Nothing else in the API is public. */
export const publicAccessRoutes = new Hono()
  .get("/", async (c) => c.json(await AccessService.status(SessionCookie.read(c))))
  .post("/setup/start", body(SetupCodeSchema), async (c) =>
    c.json(await AccessService.startSetup(c.req.valid("json").code)),
  )
  .post("/setup/finish", body(NewPasskeySchema), async (c) =>
    signedIn(c, await AccessService.finishSetup(c.req.valid("json"))),
  )
  .post("/unlock/start", async (c) => c.json(await AccessService.startUnlock()))
  .post("/unlock/finish", body(CeremonySchema), async (c) =>
    signedIn(c, await AccessService.finishUnlock(c.req.valid("json"))),
  )
  .post("/lock", async (c) => {
    await AccessService.lock(SessionCookie.read(c));
    SessionCookie.clear(c);
    return c.body(null, 204);
  });

export const passkeyRoutes = new Hono()
  .get("/", async (c) => c.json(await AccessService.listPasskeys()))
  .post("/start", async (c) => c.json(await AccessService.startAddPasskey()))
  .post("/", body(NewPasskeySchema), async (c) =>
    c.json(await AccessService.finishAddPasskey(c.req.valid("json")), 201),
  )
  .delete("/:id", passkeyParams, async (c) => {
    await AccessService.removePasskey(c.req.valid("param").id);
    return c.body(null, 204);
  });

export const settingsRoutes = new Hono()
  .get("/", async (c) => c.json(await AccessService.settings()))
  .put("/", body(AccessSettingsSchema), async (c) => {
    const token = SessionCookie.read(c);
    const { endsAt } = await AccessService.setLockAfter(token, c.req.valid("json").lockAfter);
    if (token) SessionCookie.write(c, token, endsAt);
    return c.json<AccessStatus>({ state: "signed_in", locksAt: endsAt.toISOString() });
  });
