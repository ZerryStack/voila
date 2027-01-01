import { zValidator } from "@hono/zod-validator";
import type { ApiError } from "@voila/types";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { every } from "hono/combine";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { ZodType } from "zod";
import { inject } from "#di";
import { configToken } from "#shared/config";
import { DomainError } from "#shared/domain";
import { sessionGateToken } from "#shared/http/session-gate";

const base = (): Hono => {
  const app = new Hono().basePath("/api");

  app.use(async (c, next) => {
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
    c.header("X-Content-Type-Options", "nosniff");
  });

  // A browser always sends Origin with a request that changes something, so another site can't act as the owner.
  app.use(async (c, next) => {
    const reads = c.req.method === "GET" || c.req.method === "HEAD";
    if (!reads && c.req.header("Origin") !== inject(configToken).origin) {
      return c.json<ApiError>({ code: "wrong_origin", message: "Open Voilà at its main address and try again." }, 403);
    }
    return next();
  });

  app.notFound((c) => c.json<ApiError>({ code: "not_found", message: "There is nothing at this address." }, 404));

  app.onError((error, c) => {
    if (error instanceof DomainError) {
      return c.json<ApiError>({ code: error.code, message: error.message }, error.status);
    }
    if (error instanceof HTTPException && error.status < 500) {
      return c.json<ApiError>({ code: "invalid_input", message: "That request couldn't be read." }, 400);
    }
    // Only the name and where it happened: a database error's message can quote a goal.
    const at = error.stack?.split("\n").find((line) => line.trimStart().startsWith("at "));
    console.error(`${c.req.method} ${c.req.path} failed: ${error.name}`, at?.trim());
    return c.json<ApiError>({ code: "failed", message: "Something went wrong. Try again." }, 500);
  });

  return app;
};

/** For the few calls a visitor can make before unlocking. */
export const publicApp = base;

/** For everything else. The session is checked before any route is even matched. */
export const privateApp = (): Hono => {
  const app = base();
  app.use(async (c, next) => {
    await inject(sessionGateToken).check(c);
    return next();
  });
  return app;
};

/** Reads the JSON body with a schema, and answers 400 with the first problem in words. */
export const body = <T extends ZodType>(schema: T) =>
  zValidator("json", schema, (result, c) => {
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "Check what you entered.";
      return c.json<ApiError>({ code: "invalid_input", message }, 400);
    }
  });

/** Reads what comes after the question mark. */
export const query = <T extends ZodType>(schema: T) =>
  zValidator("query", schema, (result, c) => {
    if (!result.success) return c.json<ApiError>({ code: "invalid_input", message: "That address isn't right." }, 400);
  });

/** Lets through a body of one type, up to a size. */
export const file = (type: string, maxSize: number, tooBig: string) =>
  every(
    createMiddleware(async (c, next) => {
      if (c.req.header("Content-Type") !== type) {
        return c.json<ApiError>({ code: "invalid_input", message: "That kind of file can't be used." }, 400);
      }
      return next();
    }),
    bodyLimit({ maxSize, onError: (c) => c.json<ApiError>({ code: "invalid_input", message: tooBig }, 413) }),
  );

/** Reads IDs from the address. An address that can't be one of ours is simply not found. */
export const params = <T extends ZodType>(schema: T) =>
  zValidator("param", schema, (result, c) => {
    if (!result.success) {
      return c.json<ApiError>({ code: "not_found", message: "There is nothing at this address." }, 404);
    }
  });
