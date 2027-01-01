import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { passkeyRoutes, settingsRoutes } from "#features/access/http";
import { backupsRoutes } from "#features/backups/http";
import { filesRoutes } from "#features/files/http";
import { goalCommands, goalsRoutes } from "#features/goals/http";
import { remindersRoutes } from "#features/reminders/http";
import { commandRoutes } from "#shared/commands";
import { privateApp } from "#shared/http";

register();
const app = privateApp()
  // Each feature with something to change adds its command handlers here.
  .route("/commands", commandRoutes(goalCommands))
  .route("/goals", goalsRoutes)
  .route("/files", filesRoutes)
  .route("/backups", backupsRoutes)
  .route("/reminders", remindersRoutes)
  .route("/passkeys", passkeyRoutes)
  .route("/settings", settingsRoutes);

/** Every call that needs a session. */
export default (request: Request): Response | Promise<Response> => app.fetch(request);

export const config: Config = { path: "/api/*", excludedPath: ["/api/access", "/api/access/*"] };
