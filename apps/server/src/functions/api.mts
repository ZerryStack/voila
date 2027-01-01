import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { passkeyRoutes, settingsRoutes } from "#features/access/http";
import { backupsRoutes } from "#features/backups/http";
import { goalsRoutes, photosRoutes } from "#features/goals/http";
import { remindersRoutes } from "#features/reminders/http";
import { privateApp } from "#shared/http";

register();
const app = privateApp()
  .route("/goals", goalsRoutes)
  .route("/photos", photosRoutes)
  .route("/backups", backupsRoutes)
  .route("/reminders", remindersRoutes)
  .route("/passkeys", passkeyRoutes)
  .route("/settings", settingsRoutes);

/** Every call that needs a session. */
export default (request: Request): Response | Promise<Response> => app.fetch(request);

export const config: Config = { path: "/api/*", excludedPath: ["/api/access", "/api/access/*"] };
