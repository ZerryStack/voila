import type { Page } from "@playwright/test";
import { addWin, expect, setUp, test } from "#e2e/app";
import { BUILT } from "#e2e/environment";

// Opening the app without a connection takes the service worker, and the dev server has none.
test.skip(!BUILT, "Only the built app works offline.");

const ready = (page: Page) => page.evaluate(async () => void (await navigator.serviceWorker.ready));
const titles = async (database: { query: (sql: string) => Promise<{ rows: { title: string }[] }> }) =>
  (await database.query("SELECT title FROM goals ORDER BY created_at")).rows.map(({ title }) => title);

/** Set up, unlocked once, with one goal the server knows. */
const begin = async (page: Page) => {
  await setUp(page);
  const synced = page.waitForResponse(
    async (answer) => answer.url().includes("/api/goals?") && (await answer.text()).includes("Ran a 10K"),
  );
  await addWin(page, "Ran a 10K");
  await synced;
  await ready(page);
};
const addOffline = async (page: Page, title: string) => {
  await page.getByRole("link", { name: "Add a goal" }).first().click();
  await page.getByLabel("What is the goal?").fill(title);
  await page.getByLabel(/Count to/).fill("12");
  await page.getByRole("button", { name: "Save goal" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
};
const restart = async (page: Page) => {
  await page.goto("about:blank");
  await page.goto("/");
};

test("changes made offline survive a restart and sync when the connection is back", async ({
  context,
  page,
  database,
}) => {
  await begin(page);
  await context.setOffline(true);
  await addOffline(page, "Read 12 books");
  await page.getByRole("button", { name: "Add one" }).click();
  await page.getByRole("button", { name: "Add one" }).click();
  await expect(page.getByText("You're offline. 3 changes will sync later.")).toBeVisible();
  expect(await titles(database)).toEqual(["Ran a 10K"]);

  await restart(page);
  await expect(page.getByRole("link", { name: /Read 12 books/ })).toContainText("2 of 12");
  await expect(page.getByRole("heading", { name: /1 goal done|starts here/ })).toBeVisible();

  await context.setOffline(false);
  // A page that was opened offline isn't told when that changes, and finds out by asking.
  await expect(page.getByText(/You're offline/)).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(() => titles(database)).toEqual(["Ran a 10K", "Read 12 books"]);
  const counted = async () =>
    (await database.query("SELECT count_done FROM goals WHERE title = 'Read 12 books'")).rows[0]?.count_done;
  await expect.poll(counted).toBe(2);
  await page.reload();
  await expect(page.getByRole("link", { name: /Read 12 books/ })).toContainText("2 of 12");
});

test("a new account can go offline before its first goal", async ({ context, page }) => {
  await setUp(page);
  await ready(page);
  await context.setOffline(true);
  await addOffline(page, "Read 12 books");
  await restart(page);
  await expect(page.getByRole("link", { name: /Read 12 books/ })).toBeVisible();
});

test("Face ID opens what is kept here without a connection, and nothing shows before it", async ({
  context,
  page,
  database,
}) => {
  await begin(page);
  await context.setOffline(true);
  await addOffline(page, "Learn the piano");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Lock now" }).click();
  await expect(page.getByText(/Face ID opens the goals kept on this device/)).toBeVisible();
  await restart(page);
  await expect(page.getByText(/Face ID opens the goals kept on this device/)).toBeVisible();
  expect(await page.content()).not.toContain("piano");

  await page.getByRole("button", { name: "Unlock with Face ID" }).click();
  await expect(page.getByRole("link", { name: /Learn the piano/ })).toBeVisible();

  // Locking while offline ended the server's session too, as soon as the server could hear about it.
  await context.setOffline(false);
  await page.getByRole("button", { name: "Unlock to sync" }).click({ timeout: 20_000 });
  await expect.poll(() => titles(database)).toEqual(["Ran a 10K", "Learn the piano"]);
  await expect(page.getByRole("button", { name: "Unlock to sync" })).toHaveCount(0);
});

test("when the tab that was sending closes, another takes over", async ({ context, page, database }) => {
  await begin(page);
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByRole("heading", { name: "1 goal done" })).toBeVisible();
  await context.route("**/api/commands", (route) => route.abort());
  await addOffline(page, "Read 12 books");
  await page.close();
  await context.unroute("**/api/commands");
  await expect(other.getByRole("link", { name: /Read 12 books/ })).toBeVisible();
  await expect.poll(() => titles(database)).toEqual(["Ran a 10K", "Read 12 books"]);
});

test("nothing readable is stored on the device", async ({ page }) => {
  await begin(page);
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open("voila");
      open.onsuccess = () => resolve(open.result);
    });
    const rows = await new Promise<{ data: ArrayBuffer }[]>((resolve) => {
      const all = db.transaction("items").objectStore("items").getAll();
      all.onsuccess = () => resolve(all.result);
    });
    const caches_ = await Promise.all(
      (await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map(({ url }) => url)),
    );
    return { rows: rows.map(({ data }) => new TextDecoder().decode(data)), cached: caches_.flat() };
  });
  expect(stored.rows.length).toBeGreaterThan(0);
  expect(stored.rows.join()).not.toContain("Ran a 10K");
  expect(stored.cached.filter((url) => url.includes("/api/"))).toEqual([]);
});

test("a change another device made impossible is explained, not dropped", async ({ context, page, database }) => {
  await begin(page);
  await context.setOffline(true);
  await page.getByRole("link", { name: "Ran a 10K" }).click();
  await page.getByRole("button", { name: "Move back to in progress" }).click();
  await expect(page.getByText(/1 change will sync later/)).toBeVisible();
  await database.query("UPDATE sync_state SET version = version + 1");
  await database.query("UPDATE goals SET deleted_at = now(), version = (SELECT version FROM sync_state)");

  await context.setOffline(false);
  await expect(page.getByRole("alert")).toContainText("A change to “Ran a 10K” couldn't be saved. That goal is gone.");
  await page.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a server that is down is the same as no connection", async ({ context, page, database }) => {
  await begin(page);
  await context.route("**/api/**", (route) => route.fulfill({ status: 503 }));
  await addOffline(page, "Bake bread");
  await expect(page.getByText(/1 change will sync later/)).toBeVisible();
  await context.unroute("**/api/**");
  await expect.poll(() => titles(database), { timeout: 30_000 }).toEqual(["Ran a 10K", "Bake bread"]);
});
