import { readFile } from "node:fs/promises";
import { addWin, expect, setUp, test } from "#e2e/app";

test.beforeEach(({ page }) => setUp(page));

test("a past win becomes a stone, with its note on the timeline", async ({ page }) => {
  await addWin(page, "Ran a 10K", "Rained the whole way.");
  await expect(page.getByText("Rained the whole way.")).toBeVisible();
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { name: "1 goal done" })).toBeVisible();
});

test("a goal can be added, worked on and finished", async ({ page }) => {
  await page.getByRole("link", { name: "Add a goal" }).first().click();
  await page.getByLabel("What is the goal?").fill("Swim 1 km");
  await page.getByRole("button", { name: "Add a step" }).click();
  await page.getByLabel("Step 1", { exact: true }).fill("Swim 500 m");
  await page.getByRole("button", { name: "Save goal" }).click();

  const saved = page.waitForResponse((response) => response.url().includes("/steps/") && response.ok());
  await page.getByLabel("Swim 500 m").check();
  await saved;
  await page.reload();
  await expect(page.getByText("1 of 1 steps done")).toBeVisible();

  await page.getByRole("link", { name: "Mark goal as done" }).click();
  await page.getByLabel("Your note").fill("40 lengths.");
  await page.getByRole("button", { name: "Place the stone" }).click();
  await expect(page.getByRole("heading", { name: /Your first of/ })).toBeVisible();
});

test("a goal can be renamed, reopened and deleted", async ({ page }) => {
  await addWin(page, "Ran a 10K");
  await page.getByRole("link", { name: "Ran a 10K" }).click();
  await page.getByRole("link", { name: "Edit goal" }).click();
  await page.getByLabel("What is the goal?").fill("Ran a half marathon");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Ran a half marathon" })).toBeVisible();

  await page.getByRole("button", { name: "Move back to in progress" }).click();
  await expect(page.getByRole("link", { name: "Mark goal as done" })).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete goal" }).click();
  await expect(page.getByRole("heading", { name: /starts here/ })).toBeVisible();
  await expect(page.getByText("Ran a half marathon")).toHaveCount(0);
});

test("the download has every goal in it", async ({ page }) => {
  await addWin(page, "Ran a 10K");
  await page.getByRole("link", { name: "Access" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download all goals" }).click();
  const file = JSON.parse(await readFile(await (await downloading).path(), "utf8"));
  expect(file.goals).toMatchObject([{ title: "Ran a 10K" }]);
});
