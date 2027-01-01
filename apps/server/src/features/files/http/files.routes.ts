import { FileRules } from "@voila/domain";
import { FileIdSchema } from "@voila/types";
import { Hono } from "hono";
import { z } from "zod";
import { FilesService } from "#features/files/http/files.service";
import { file, params } from "#shared/http";

const oneFile = params(z.object({ id: FileIdSchema }));

export const filesRoutes = new Hono()
  /** The browser may keep a copy, but must ask each time, so the session is always checked. A file never changes. */
  .get("/:id", oneFile, async (c) => {
    const { id } = c.req.valid("param");
    const headers = { ETag: `"${id}"`, "Cache-Control": "private, no-cache" };
    const alreadyHasIt = c.req.header("If-None-Match")?.includes(headers.ETag);
    if (alreadyHasIt) return c.body(null, 304, headers);
    const { bytes, type } = await FilesService.open(id);
    return c.body(bytes, 200, { ...headers, "Content-Type": type });
  })
  .put("/:id", oneFile, file(FileRules.MOST_BYTES, "That file is too big."), async (c) => {
    await FilesService.upload(c.req.valid("param").id, await c.req.arrayBuffer());
    return c.body(null, 204);
  });
