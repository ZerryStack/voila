/**
 * The real client, the real API and a real Postgres, in a real browser with a simulated Face ID. It covers what must
 * never break: setup works once, a stranger sees only the lock, a goal can be added and finished, and locking hides it.
 *
 *   bun run test:e2e
 */
import assert from "node:assert/strict";
import { join } from "node:path";
import { type BrowserContext, chromium, type Page } from "playwright";

const root = join(import.meta.dir, "..");
const ORIGIN = "http://localhost:5173";
const SETUP_CODE = "an-end-to-end-setup-code";
const env = { ...process.env, SETUP_CODE, SITE_ORIGIN: ORIGIN, TZ: "UTC" };

await Bun.$`bun run build`.cwd(root).quiet();
const api = Bun.spawn(["bun", "dev/serve.ts", "--fresh"], { cwd: join(root, "apps/server"), env, stderr: "inherit" });
const web = Bun.spawn(["bun", "run", "preview"], { cwd: join(root, "apps/client"), env, stdout: "ignore" });
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

const waitForServer = async () => {
  for (let tries = 0; tries < 100; tries++) {
    const response = await fetch("http://localhost:8888/api/access").catch(() => null);
    if (response?.ok) return;
    await Bun.sleep(150);
  }
  throw new Error("The app never started.");
};

/** The headers Netlify will send, so a content policy that breaks the app breaks it here first. */
const { headers: rules } = Bun.TOML.parse(await Bun.file(join(root, "netlify.toml")).text()) as {
  headers: { values: Record<string, string> }[];
};
const { "Strict-Transport-Security": _onlyOverHttps, ...pageHeaders } = rules[0]?.values ?? {};

const openPhone = async (): Promise<{ context: BrowserContext; page: Page; errors: string[] }> => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors: string[] = [];
  await page.route(`${ORIGIN}/**`, async (route) => {
    if (route.request().resourceType() !== "document") return route.fallback();
    const response = await route.fetch();
    return route.fulfill({ response, headers: { ...response.headers(), ...pageHeaders } });
  });
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return { context, page, errors };
};

/** A device with a passkey store and a face that always matches. */
const giveFaceId = async (context: BrowserContext, page: Page) => {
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

const step = async (name: string, work: () => Promise<void>) => {
  await work();
  console.log(`✓ ${name}`);
};

try {
  await waitForServer();
  const { context, page, errors } = await openPhone();
  await giveFaceId(context, page);
  const button = (name: string) => page.getByRole("button", { name });
  const heading = (name: string | RegExp) => page.getByRole("heading", { name }).waitFor({ timeout: 8000 });

  await step("a wrong setup code is refused", async () => {
    await page.goto(ORIGIN);
    await page.getByLabel("Setup code").fill("not-the-right-code");
    await button("Set up Face ID").click();
    await page.getByText("That setup code isn't right.").waitFor();
  });

  await step("the right code sets up Face ID and opens the app", async () => {
    await page.getByLabel("Setup code").fill(SETUP_CODE);
    await button("Set up Face ID").click();
    await heading(/starts here/);
  });

  await step("a past win becomes the first stone", async () => {
    await page.getByRole("link", { name: "Add a goal" }).first().click();
    await page.getByText("Already did it").click();
    await page.getByLabel("What did you do?").fill("Ran a 10K");
    await page.getByLabel(/remember/).fill("Rained the whole way.");
    await button("Place the stone").click();
    await heading("Timeline");
    await page.getByText("Rained the whole way.").waitFor();
  });

  await step("a goal can be added, worked on and finished", async () => {
    await page.getByRole("link", { name: "Add a goal" }).click();
    await page.getByLabel("What is the goal?").fill("Swim 1 km");
    await button("Add a step").click();
    await page.getByLabel("Step 1", { exact: true }).fill("Swim 500 m");
    await button("Save goal").click();
    await page.getByLabel("Swim 500 m").check();
    await page.getByText("1 of 1 steps done").waitFor();
    await page.reload();
    await page.getByText("1 of 1 steps done").waitFor();
    await page.getByRole("link", { name: "Mark goal as done" }).click();
    await page.getByLabel("Your note").fill("40 lengths.");
    await button("Place the stone").click();
    await heading(/That makes 2/);
    await page.getByRole("link", { name: "Back to home" }).click();
    await heading("2 goals done");
  });

  await step("a goal can be edited, reopened and deleted", async () => {
    await page.getByRole("link", { name: "Ran a 10K" }).click();
    await page.getByRole("link", { name: "Edit goal" }).click();
    await page.getByLabel("What is the goal?").fill("Ran a half marathon");
    await button("Save changes").click();
    await heading("Ran a half marathon");
    await button("Move back to in progress").click();
    await page.getByRole("link", { name: "Mark goal as done" }).waitFor();
    await button("Delete").click();
    await button("Delete goal").click();
    await heading("1 goal done");
  });

  await step("the download has every goal in it", async () => {
    await page.getByRole("link", { name: "Access" }).click();
    const [file] = await Promise.all([page.waitForEvent("download"), button("Download all goals").click()]);
    const saved = JSON.parse(await Bun.file(await file.path()).text());
    assert.deepEqual(
      saved.goals.map((goal: { title: string }) => goal.title),
      ["Swim 1 km"],
    );
  });

  await step("locking hides everything, and Face ID opens it again", async () => {
    await button("Lock now").click();
    await button("Unlock with Face ID").waitFor();
    assert.equal(await page.getByText("Swim 1 km").count(), 0);
    await page.reload();
    await button("Unlock with Face ID").click();
    await page.getByRole("link", { name: "Home" }).click();
    await heading("1 goal done");
  });

  await step("a session that ends elsewhere locks this screen", async () => {
    await context.clearCookies();
    await page.getByRole("link", { name: "Access" }).click();
    await page.getByText("1 day").click();
    await button("Unlock with Face ID").waitFor();
    assert.equal(await page.getByText("Swim 1 km").count(), 0);
  });

  await step("a stranger sees a lock, can't set up again, and gets no data", async () => {
    const stranger = await openPhone();
    await giveFaceId(stranger.context, stranger.page);
    await stranger.page.goto(`${ORIGIN}/timeline`);
    await stranger.page.getByRole("button", { name: "Unlock with Face ID" }).waitFor();
    assert.equal(await stranger.page.getByLabel("Setup code").count(), 0);
    assert.ok(!(await stranger.page.content()).includes("Swim"));
    const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
    const goals = await fetch(`${ORIGIN}/api/goals`);
    assert.equal(goals.status, 401);
    const setup = { method: "POST", headers, body: JSON.stringify({ code: SETUP_CODE }) };
    assert.equal((await fetch(`${ORIGIN}/api/access/setup/start`, setup)).status, 409);
    await stranger.context.close();
  });

  assert.deepEqual(errors, []);
  console.log("All good.");
} catch (error) {
  for (const context of browser.contexts()) {
    for (const page of context.pages()) await page.screenshot({ path: join(root, "screenshots/e2e-failure.png") });
  }
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  api.kill();
  web.kill();
}
