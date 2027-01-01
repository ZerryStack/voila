import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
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

  // The tick's own answer. The one for the new goal can still be on its way.
  const saved = page.waitForResponse(
    (response) => response.ok() && (response.request().postData() ?? "").includes("step.setDone"),
  );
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

/** A picture drawn in the browser, as a file to choose. */
const picture = async (page: Page) => {
  const data = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 3000, height: 2000 });
    canvas.getContext("2d")?.fillRect(0, 0, 1500, 2000);
    return canvas.toDataURL("image/png").split(",")[1] ?? "";
  });
  return { name: "photo.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") };
};

test("a goal can wait for someday, then be counted to the end with notes on the way", async ({ page }) => {
  await page.getByRole("link", { name: "Add a goal" }).first().click();
  await page.getByText("Someday", { exact: true }).click();
  await page.getByLabel("What is the goal?").fill("Read 3 books");
  await page.getByLabel(/Count to/).fill("3");
  await page.getByRole("button", { name: "Save goal" }).click();
  await page.getByRole("button", { name: "Start working on it" }).click();

  const more = page.getByRole("button", { name: "Add one" });
  for (let tap = 0; tap < 3; tap++) await more.click();
  await expect(page.getByText(/You got there/)).toBeVisible();
  await page.getByLabel("How is it going?").fill("The last one was the best.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByLabel("How is it going?")).toHaveValue("");
  await page.reload();
  await expect(page.getByText("The last one was the best.")).toBeVisible();
  await expect(page.getByText("3of 3")).toBeVisible();
});

test("a download brings back a deleted goal, photo and all", async ({ page, strangersPage }) => {
  await addWin(page, "Ran a 10K", "Rained the whole way.");
  await page.getByRole("link", { name: "Ran a 10K" }).click();
  await page.getByLabel("Add photos").setInputFiles(await picture(page));
  const photo = page.getByAltText("Photo 1 of “Ran a 10K”");
  const loaded = () => photo.evaluate((image: HTMLImageElement) => image.naturalWidth);
  await expect.poll(loaded).toBe(1600);
  // Shown from this device until the server has it, and from there after a reload.
  const source = () => photo.evaluate((image: HTMLImageElement) => image.src);
  expect(await source()).toMatch(/^blob:/);
  await expect.poll(async () => page.reload().then(source)).toContain("/api/photos/");
  await expect.poll(loaded).toBe(1600);
  const address = await photo.evaluate((image: HTMLImageElement) => image.src);
  expect((await strangersPage.request.get(address)).status()).toBe(401);

  await page.getByRole("link", { name: "Settings" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download everything" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^voila-.*\.zip$/);
  const file = { name: "voila.zip", mimeType: "application/zip", buffer: await readFile(await download.path()) };

  await page.getByLabel("Import a download").setInputFiles(file);
  await expect(page.getByText("Everything in it is already here.")).toBeVisible();

  await page.getByRole("link", { name: "Home" }).click();
  await page
    .getByRole("link", { name: /Ran a 10K/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete goal" }).click();
  await expect(page.getByRole("heading", { name: /starts here/ })).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Import a download").setInputFiles(file);
  await expect(page.getByText("1 goal came back.")).toBeVisible();
  await page.getByRole("link", { name: "Timeline" }).click();
  await page.getByRole("link", { name: "Ran a 10K" }).click();
  await expect.poll(loaded).toBe(1600);
});

test("a year can be saved as an image", async ({ page }) => {
  await addWin(page, "Ran a 10K");
  await page.getByRole("link", { name: "Year" }).click();
  await page.getByRole("button", { name: "Save as an image" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save image" }).click();
  expect((await readFile(await (await downloading).path())).subarray(1, 4).toString()).toBe("PNG");
});
