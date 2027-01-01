import type { Config } from "@netlify/functions";
import { register } from "#di/register";
import { publicAccessRoutes } from "#features/access/http";
import { publicApp } from "#shared/http";

register();
const app = publicApp().route("/access", publicAccessRoutes);

/** The calls anyone can make, in a function of their own so they can have a strict rate limit. */
export default (request: Request): Response | Promise<Response> => app.fetch(request);

export const config: Config = {
  path: ["/api/access", "/api/access/*"],
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 40 },
};
