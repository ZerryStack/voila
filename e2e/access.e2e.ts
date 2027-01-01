import { addWin, expect, setUp, test } from "#e2e/app";
import { ORIGIN, SETUP_CODE } from "#e2e/environment";

test("a wrong setup code is refused", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Setup code").fill("not-the-right-code");
  await page.getByRole("button", { name: "Set up Face ID" }).click();
  await expect(page.getByText("That setup code isn't right.")).toBeVisible();
});

test("locking hides everything, and Face ID opens it again", async ({ page }) => {
  await setUp(page);
  await addWin(page, "Ran a 10K");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Lock now" }).click();
  await expect(page.getByRole("button", { name: "Unlock with Face ID" })).toBeVisible();
  await expect(page.getByText("Ran a 10K")).toHaveCount(0);

  await page.reload();
  await page.getByRole("button", { name: "Unlock with Face ID" }).click();
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { name: "1 goal done" })).toBeVisible();
});

test("a session that ends elsewhere locks this screen", async ({ context, page }) => {
  await setUp(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await context.clearCookies();
  await page.getByText("1 day").click();
  await expect(page.getByRole("button", { name: "Unlock with Face ID" })).toBeVisible();
});

test("a stranger sees a lock, can't set up again, and gets no data", async ({ page, strangersPage, request }) => {
  await setUp(page);
  await addWin(page, "Ran a 10K");

  await strangersPage.goto(`${ORIGIN}/timeline`);
  await expect(strangersPage.getByRole("button", { name: "Unlock with Face ID" })).toBeVisible();
  await expect(strangersPage.getByLabel("Setup code")).toHaveCount(0);
  expect(await strangersPage.content()).not.toContain("Ran a 10K");

  expect((await request.get(`${ORIGIN}/api/goals`)).status()).toBe(401);
  const again = await request.post(`${ORIGIN}/api/access/setup/start`, {
    headers: { Origin: ORIGIN },
    data: { code: SETUP_CODE },
  });
  expect(again.status()).toBe(409);
});
