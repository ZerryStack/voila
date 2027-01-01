import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { passkeyRoutes, settingsRoutes } from "#features/access/http";
import { goalsRoutes } from "#features/goals/http";
import { privateApp } from "#shared/http";

register();
const app = privateApp()
  .route("/goals", goalsRoutes)
  .route("/passkeys", passkeyRoutes)
  .route("/settings", settingsRoutes);

/** Every call that needs a session. */
export default (request: Request): Response | Promise<Response> => app.fetch(request);

export const config: Config = { path: "/api/*", excludedPath: ["/api/access", "/api/access/*"] };
