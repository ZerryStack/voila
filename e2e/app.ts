import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, test as base, expect, type Page } from "@playwright/test";
import { startPostgres } from "@voila/server/testing/postgres";
import pg from "pg";
import { API_PORT, BUILT, ORIGIN, SETUP_CODE } from "#e2e/environment";

/** The headers Netlify will send, so a content policy that breaks the app breaks a test first. */
const productionHeaders = async (): Promise<Record<string, string>> => {
  const section = (await readFile("netlify.toml", "utf8")).split("[headers.values]")[1] ?? "";
  const headers = Object.fromEntries(
    [...section.matchAll(/^\s*([\w-]+) = "(.*)"$/gm)].map(([, name, value]) => [name, value]),
  );
  expect(headers).toHaveProperty("Content-Security-Policy");
  delete headers["Strict-Transport-Security"]; // Only means something over https.
  return headers as Record<string, string>;
};

/** A device whose face always matches. Its passkeys are real: only the sensor is pretend. */
const giveFaceId = async (context: BrowserContext, page: Page): Promise<void> => {
  const client = await context.newCDPSession(page);
  await client.send("WebAuthn.enable");
  await client.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
};

interface Fixtures {
  /** Starts every test from an empty database. */
  emptied: undefined;
  /** Another person's phone, with its own Face ID. */
  strangersPage: Page;
}

interface WorkerFixtures {
  database: pg.Pool;
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  /** Postgres in Docker, and the API running on it. */
  database: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads a fixture's needs from this pattern.
    async ({}, use) => {
      const postgres = await startPostgres("netlify/database/migrations");
      const files = await mkdtemp(join(tmpdir(), "voila-e2e-"));
      const api = spawn("bun", ["dev/serve.ts"], {
        cwd: "apps/server",
        stdio: ["ignore", "ignore", "inherit"],
        env: {
          ...process.env,
          DATABASE_URL: postgres.url,
          API_PORT: String(API_PORT),
          SITE_ORIGIN: ORIGIN,
          SETUP_CODE,
        },
      });
      const pool = new pg.Pool({ connectionString: postgres.url });
      try {
        await expect(async () => {
          expect((await fetch(`http://localhost:${API_PORT}/api/access`)).status).toBe(200);
        }).toPass({ timeout: 20_000 });
        await use(pool);
      } finally {
        await pool.end();
        api.kill();
        await postgres.stop();
        await rm(files, { recursive: true, force: true });
      }
    },
    { scope: "worker", timeout: 180_000 },
  ],

  emptied: [
    async ({ database }, use) => {
      await database.query(
        "TRUNCATE owner, passkeys, challenges, sessions, goals, push_keys, push_subscriptions RESTART IDENTITY CASCADE",
      );
      await use(undefined);
    },
    { auto: true },
  ],

  context: async ({ context }, use) => {
    if (BUILT) {
      const headers = await productionHeaders();
      await context.route(`${ORIGIN}/**`, async (route) => {
        if (route.request().resourceType() !== "document") return route.fallback();
        const response = await route.fetch();
        return route.fulfill({ response, headers: { ...response.headers(), ...headers } });
      });
    }
    await use(context);
  },

  /** A phone with Face ID. The test fails if the page throws or its content policy blocks something. */
  page: async ({ context, page }, use) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy")) problems.push(message.text().slice(0, 300));
    });
    await giveFaceId(context, page);
    await use(page);
    expect(problems).toEqual([]);
  },

  strangersPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await giveFaceId(context, page);
    await use(page);
    await context.close();
  },
});

export { expect };

/** First visit: claims the site with the setup code, and lands on an empty home screen. */
export const setUp = async (page: Page): Promise<void> => {
  await page.goto("/");
  await page.getByLabel("Setup code").fill(SETUP_CODE);
  await page.getByRole("button", { name: "Set up Face ID" }).click();
  await expect(page.getByRole("heading", { name: /starts here/ })).toBeVisible();
};

export const addWin = async (page: Page, title: string, note = ""): Promise<void> => {
  await page.getByRole("link", { name: "Add a goal" }).first().click();
  await page.getByText("Did it").click();
  await page.getByLabel("What did you do?").fill(title);
  await page.getByLabel(/remember/).fill(note);
  await page.getByRole("button", { name: "Place the stone" }).click();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
};
