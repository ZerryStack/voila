import { type CommandResults, SubmitCommandsSchema } from "@voila/types";
import { Hono } from "hono";
import type { CommandHandlers } from "#shared/commands/command-handlers";
import { CommandsService } from "#shared/commands/commands.service";
import { body } from "#shared/http";

/** The one address every change goes through. Each feature hands in the commands it handles. */
export const commandRoutes = (...features: CommandHandlers[]): Hono => {
  const types = features.flatMap((feature) => feature.types);
  const twice = types.find((type, index) => types.indexOf(type) !== index);
  if (twice) throw new Error(`Two features handle "${twice}".`);
  return new Hono().post("/", body(SubmitCommandsSchema), async (c) =>
    c.json<CommandResults>({ results: await CommandsService.run(c.req.valid("json").commands, features) }),
  );
};
