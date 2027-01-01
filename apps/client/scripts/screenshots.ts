/**
 * Saves a PNG of every story, and fails if one throws or its play function does.
 *
 *   bun run screenshots <folder> [--filter <text in the story id>] [--no-build]
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: { filter: { type: "string", default: "" }, "no-build": { type: "boolean", default: false } },
});
const folder = positionals[0] ?? "screenshots";
const built = join(import.meta.dir, "..", "storybook-static");
const SIZES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 834, height: 1112 },
  desktop: { width: 1280, height: 860 },
};

if (!values["no-build"]) await Bun.$`bun run build-storybook`.cwd(join(import.meta.dir, ".."));
await mkdir(folder, { recursive: true });

const server = Bun.serve({
  port: 0,
  fetch: async (request) => {
    const file = Bun.file(join(built, new URL(request.url).pathname));
    const exists = await file.exists();
    return exists ? new Response(file) : new Response("Not found", { status: 404 });
  },
});

const index = (await Bun.file(join(built, "index.json")).json()) as {
  entries: Record<string, { id: string; type: string }>;
};
const ids = Object.values(index.entries)
  .filter(({ id, type }) => type === "story" && id.includes(values.filter))
  .map(({ id }) => id);
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const broken: string[] = [];

/** Takes the picture, and returns what was wrong with the story. */
const capture = async (id: string): Promise<string[]> => {
  const failures: string[] = [];
  const onDesktop = id.endsWith("desktop");
  const onTablet = id.endsWith("tablet");
  const size = onDesktop ? SIZES.desktop : onTablet ? SIZES.tablet : SIZES.phone;
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, reducedMotion: "reduce" });
  page.on("pageerror", (error) => failures.push(`${id}: ${error.message}`));
  // Storybook says how a story ended on its channel, play function included. Listen from before it starts.
  await page.addInitScript(() => {
    const scope = window as unknown as Record<string, unknown>;
    const listen = setInterval(() => {
      const channel = scope.__STORYBOOK_ADDONS_CHANNEL__ as { on(name: string, done: (data: unknown) => void): void };
      if (!channel) return;
      clearInterval(listen);
      channel.on("playFunctionThrewException", (error) => {
        scope.storyError = (error as Error).message;
      });
      channel.on("storyFinished", (result) => {
        scope.storyStatus = (result as { status: string }).status;
      });
    }, 1);
  });
  await page.goto(`${server.url}iframe.html?id=${id}&viewMode=story`);
  const ended = await page
    .waitForFunction(() => (window as unknown as Record<string, unknown>).storyStatus, null, { timeout: 20_000 })
    .then((status) => status.jsonValue())
    .catch(() => "never finished");
  // A play function that throws still ends in "success", so the exception is what counts.
  const thrown = await page.evaluate(() => (window as unknown as Record<string, unknown>).storyError);
  const failed = ended !== "success" || thrown;
  if (failed) failures.push(`${id}: ${String(thrown ?? ended).slice(0, 400)}`);
  await page.waitForFunction(() => document.fonts.status === "loaded");
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) failures.push(`${id}: ${overflow}px wider than the screen`);
  await page.screenshot({ path: join(folder, `${id}.png`), fullPage: true });
  await page.close();
  return failures;
};

const queue = [...ids];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      // Once more on a fresh page: a busy machine can be too slow once, and a broken story is broken twice.
      const problems = await capture(id);
      const isSuspect = problems.length > 0;
      if (isSuspect) broken.push(...(await capture(id)));
    }
  }),
);

await browser.close();
await server.stop();
console.log(`${ids.length} stories saved to ${folder}`);
if (broken.length > 0) {
  console.error(broken.join("\n"));
  process.exit(1);
}
