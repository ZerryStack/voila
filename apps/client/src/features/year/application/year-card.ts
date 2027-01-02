import type { Goal } from "@voila/types";
import { CARD, type CardStone, YearCardView } from "#features/year/domain";
import { strings } from "#features/year/language";
import { shareFile } from "#shared/lib";
import { attempt } from "#shared/toast";

/** The same outlines as the stones on screen: how far each corner reaches across, and down. */
const CORNERS: Record<CardStone["shape"], [number, number][]> = {
  a: [
    [0.48, 0.62],
    [0.52, 0.56],
    [0.44, 0.44],
    [0.56, 0.38],
  ],
  b: [
    [0.54, 0.56],
    [0.46, 0.64],
    [0.52, 0.4],
    [0.48, 0.44],
  ],
};

const color = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

const fitted = (pen: CanvasRenderingContext2D, text: string, width: number): string => {
  const fits = (candidate: string): boolean => pen.measureText(candidate).width <= width;
  const fitsWhole = fits(text);
  if (fitsWhole) return text;
  let short = text;
  let fitsNow = false;
  while (short && !fitsNow) {
    short = short.slice(0, -1);
    fitsNow = fits(`${short}…`);
  }
  return `${short.trimEnd()}…`;
};

const paint = (pen: CanvasRenderingContext2D, goals: readonly Goal[], year: number, total: number): void => {
  const middle = CARD.width / 2;
  pen.fillStyle = color("pine");
  pen.fillRect(0, 0, CARD.width, CARD.height);

  pen.textBaseline = "alphabetic";
  pen.fillStyle = "white";
  pen.font = '700 124px "Bricolage Grotesque"';
  pen.fillText(fitted(pen, strings.t("card.title", { count: total }), CARD.width - 2 * CARD.margin), CARD.margin, 214);
  pen.fillStyle = color("pine-text");
  pen.font = '500 60px "Bricolage Grotesque"';
  pen.fillText(String(year), CARD.margin, 302);

  pen.textAlign = "center";
  const stones = YearCardView.stones(goals, year);
  const [top] = stones;
  const leavesSomeOut = top !== undefined && total > stones.length;
  if (leavesSomeOut) {
    pen.font = "400 34px Figtree";
    pen.fillText(strings.t("card.more", { count: total - stones.length }), middle, top.y - 26);
  }
  for (const stone of stones) {
    pen.beginPath();
    pen.roundRect(
      stone.x,
      stone.y,
      stone.width,
      stone.height,
      CORNERS[stone.shape].map(([across, down]) => ({ x: across * stone.width, y: down * stone.height })),
    );
    pen.fillStyle = color(stone.area);
    pen.fill();
    const center = stone.x + stone.width / 2;
    const size = Math.min(36, stone.height * 0.36);
    pen.fillStyle = color("ink");
    pen.font = `600 ${size}px Figtree`;
    pen.fillText(fitted(pen, stone.title, stone.width * 0.74), center, stone.y + stone.height * 0.48);
    pen.font = `400 ${size * 0.8}px Figtree`;
    pen.fillText(stone.day, center, stone.y + stone.height * 0.8);
  }

  pen.fillStyle = color("pine-deep");
  pen.beginPath();
  pen.roundRect(CARD.margin, CARD.ground, CARD.width - 2 * CARD.margin, 18, 9);
  pen.fill();
  pen.fillStyle = color("pine-text");
  pen.font = '700 46px "Bricolage Grotesque"';
  pen.fillText("Voilà", middle, CARD.ground + 104);
};

export const YearCardCommands = {
  draw: (canvas: HTMLCanvasElement, goals: readonly Goal[], year: number, total: number) =>
    attempt(async () => {
      // A font that no text on the page has used yet isn't loaded, and a canvas won't wait for it.
      const fonts = [
        '700 1em "Bricolage Grotesque"',
        '500 1em "Bricolage Grotesque"',
        "400 1em Figtree",
        "600 1em Figtree",
      ];
      await Promise.all(fonts.map((font) => document.fonts.load(font)));
      Object.assign(canvas, { width: CARD.width, height: CARD.height });
      const pen = canvas.getContext("2d");
      if (!pen) throw new Error("No canvas.");
      paint(pen, goals, year, total);
      return canvas;
    }),

  share: (canvas: HTMLCanvasElement, year: number) =>
    attempt(async () => {
      const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!image) throw new Error("No image.");
      await shareFile(new File([image], `voila-${year}.png`, { type: "image/png" }));
      return year;
    }),
} as const;
