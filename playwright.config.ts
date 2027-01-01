import { defineConfig, devices } from "@playwright/test";
import { API_PORT, BUILT, ORIGIN, WEB_PORT } from "#e2e/environment";

/**
 * The whole app in a browser. It needs Docker, and runs in GitHub Actions, against the built client so that what is
 * tested is what ships. Without CI set it uses the dev server, which skips the build.
 */
export default defineConfig({
  testDir: "e2e",
  // Not *.spec.ts or *.test.ts: `bun test` runs those, and Netlify's build runs `bun test`.
  testMatch: "**/*.e2e.ts",
  // Everyone shares one app with one owner, so tests take turns.
  workers: 1,
  forbidOnly: BUILT,
  retries: BUILT ? 1 : 0,
  reporter: BUILT ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["iPhone 15"],
    defaultBrowserType: "chromium",
    baseURL: ORIGIN,
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  },
  webServer: {
    command: BUILT ? "bun run build && bun run --cwd apps/client preview" : "bun run --cwd apps/client dev",
    url: ORIGIN,
    timeout: 120_000,
    env: { WEB_PORT: String(WEB_PORT), API_PORT: String(API_PORT) },
  },
});
